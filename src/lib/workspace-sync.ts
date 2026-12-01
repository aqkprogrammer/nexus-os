import { weekKey, type ActivityEntry, type History } from "./activity";
import { changes, mergeState } from "./merge";
import { readPermissions, readPrivacy } from "./privacy";
import { focusHours } from "./stats";
import { emptyWorkspace, savedState, useStore, type Store } from "./store";

const ENDPOINT = "/api/workspace";
const SAVE_DELAY_MS = 500;
const RETRY_DELAY_MS = 5000;
/** Browsers refuse larger bodies on a request that has to outlive the page. */
const KEEPALIVE_LIMIT = 60_000;

let version = 0;
let lastSaved = "";
/** The last state this page and the server agreed on, which is what a merge compares both sides with. */
let base: Record<string, unknown> = {};
let saving = false;
let warned = false;
let timer: ReturnType<typeof setTimeout> | undefined;

const snapshot = () => JSON.stringify(savedState(useStore.getState()));

const toSignIn = () => window.location.replace("/login");

function later(ms: number) {
  clearTimeout(timer);
  timer = setTimeout(() => void saveWorkspace(), ms);
}

/** Settings saved by an older version may be missing choices or name ones that no longer exist. */
const normal = (state: Partial<Store>): Partial<Store> => ({ ...state, privacy: readPrivacy(state.privacy), permissions: readPermissions(state.permissions) });

function apply(state: Partial<Store>, next: number) {
  useStore.setState(normal(state));
  version = next;
  lastSaved = snapshot();
  base = JSON.parse(lastSaved) as Record<string, unknown>;
}

/** Keeps the edits made here and the ones saved elsewhere, then saves the result on top of the newer version. */
function merge(state: Partial<Store>, next: number, from = base) {
  // A saved workspace can lack a setting added since, so it falls back to what this page already has.
  const theirs: Record<string, unknown> = { ...from, ...normal(state) };
  const mine = JSON.parse(snapshot()) as Record<string, unknown>;
  useStore.setState(mergeState(from, mine, theirs) as Partial<Store>);
  version = next;
  lastSaved = "";
  base = theirs;
}

/** Returns false when the visitor is being sent to sign in. Throws if the workspace can't be read. */
export async function loadWorkspace() {
  const res = await fetch(ENDPOINT, { cache: "no-store" });
  if (res.status === 401) {
    toSignIn();
    return false;
  }
  if (!res.ok) throw new Error(`Workspace request failed: ${res.status}`);

  const saved = (await res.json()) as { account: NonNullable<Store["account"]>; state: Partial<Store> | null; version: number; history: History };
  useStore.setState({ account: saved.account, timeline: saved.history });
  if (saved.state) {
    apply(saved.state, saved.version);
  } else {
    useStore.setState(emptyWorkspace());
    useStore.getState().setProfile({ name: saved.account.name });
    base = JSON.parse(snapshot()) as Record<string, unknown>;
  }
  return true;
}

let inFlight: Promise<void> = Promise.resolve();

/** Saves now. If a save is already under way, waits for it, then saves anything that changed since it started. */
export function saveWorkspace(keepalive = false): Promise<void> {
  if (saving) return inFlight.then(() => saveWorkspace(keepalive));
  inFlight = save(keepalive);
  return inFlight;
}

async function save(keepalive: boolean) {
  clearTimeout(timer);
  const body = snapshot();
  const { outbox, events } = useStore.getState();
  if (saving || (body === lastSaved && !outbox.add.length && !outbox.remove.length)) return;

  saving = true;
  try {
    // Activity and this week's focus hours travel with the save, so they land only if it does.
    const extra = JSON.stringify({ activity: outbox, focusWeek: { week: weekKey(Date.now()), hours: focusHours(events) } });
    // Only what changed is sent, with what it changed from, so the server can merge even if this page is already gone.
    const content = version ? JSON.stringify(changes(base, JSON.parse(body) as Record<string, unknown>)) : `{"state":${body}}`;
    const request = `{${content.slice(1, -1)},"version":${version},${extra.slice(1, -1)}}`;
    const res = await fetch(ENDPOINT, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: request,
      keepalive: keepalive && request.length < KEEPALIVE_LIMIT,
    });
    if (res.status === 401) return toSignIn();
    if (res.status !== 200 && res.status !== 409) throw new Error(`Workspace save failed: ${res.status}`);

    const result = (await res.json()) as { state?: Partial<Store> | null; version: number };
    if (res.status === 409 && result.state) {
      merge(result.state, result.version);
    } else {
      version = result.version;
      if (res.status === 200) {
        lastSaved = body;
        base = JSON.parse(body) as Record<string, unknown>;
        sent(outbox.add, outbox.remove);
        // Someone else had saved too. Brings their changes in without touching edits made since this save was sent.
        if (result.state) merge(result.state, result.version, base);
      }
    }
    warned = false;
    const pending = useStore.getState().outbox;
    if (snapshot() !== lastSaved || pending.add.length || pending.remove.length) later(SAVE_DELAY_MS);
  } catch {
    if (!warned) useStore.getState().toast("Couldn't save your latest changes. Retrying...", "warn");
    warned = true;
    later(RETRY_DELAY_MS);
  } finally {
    saving = false;
  }
}

/** Drops activity the server now has, keeping anything added while the save was in flight. */
function sent(added: ActivityEntry[], removed: string[]) {
  useStore.setState((s) => ({
    outbox: { add: s.outbox.add.filter((e) => !added.includes(e)), remove: s.outbox.remove.filter((k) => !removed.includes(k)) },
  }));
}

/** Picks up changes from another tab or device, unless this one has edits still to save. */
async function refresh() {
  if (saving || snapshot() !== lastSaved) return;
  const res = await fetch(ENDPOINT, { cache: "no-store" });
  if (!res.ok) return;
  const saved = (await res.json()) as { state: Partial<Store> | null; version: number };
  if (saved.state && saved.version > version && snapshot() === lastSaved) apply(saved.state, saved.version);
}

export function startSync() {
  const unsubscribe = useStore.subscribe(() => later(SAVE_DELAY_MS));
  const onVisibility = () => void (document.visibilityState === "hidden" ? saveWorkspace(true) : refresh());
  const onPageHide = () => void saveWorkspace(true);

  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);
  later(SAVE_DELAY_MS);

  return () => {
    unsubscribe();
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pagehide", onPageHide);
  };
}

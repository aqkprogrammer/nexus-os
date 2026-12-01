import type { BrowserContext, Page } from "@playwright/test";
import { dueSummaries } from "../src/lib/digest";
import { applyPatch, changes, mergeState } from "../src/lib/merge";
import { aiPolicy, describeContext, limitContext } from "../src/lib/privacy";
import { sql } from "./db";
import { ask, chat, expect, ORIGIN, signUp, test } from "./helpers";

test.use({ signedIn: false });

const headers = { origin: ORIGIN };
const DAY = 86_400_000;

async function account(context: BrowserContext, state: object = {}) {
  const email = await signUp(context.request);
  const res = await context.request.put("/api/workspace", { headers, data: { state: { tourDone: true, sample: false, priorities: [], memories: [], actions: [], history: [], ...state }, version: 0 } });
  expect(res.status()).toBe(200);
  return email;
}

const saved = async (context: BrowserContext) => (await (await context.request.get("/api/workspace")).json()) as { state: Record<string, any>; version: number };
const audit = async (context: BrowserContext) => ((await (await context.request.get("/api/audit")).json()) as { events: { who: string; what: string }[] }).events;
const run = (context: BrowserContext, context_: object = {}) => context.request.post("/api/agents/run", { headers, data: { agent: "planner", task: "Plan my week", context: context_ } });

test.describe("privacy policy", () => {
  const full = { user: 1, now: 1, priorities: [{}], memories: [{ pinned: true }, { pinned: false }], unreadEmail: [{}], googleCalendarToday: [{}] };

  test("limits what a request includes", () => {
    const only = limitContext(full, aiPolicy({ privacy: { aiMemories: "pinned" } }));
    expect(only.memories).toEqual([{ pinned: true }]);
    expect(only).not.toHaveProperty("unreadEmail");
    expect(limitContext(full, aiPolicy({ privacy: { aiMemories: "none", aiGoogle: true } }))).toMatchObject({ memories: [], unreadEmail: [{}] });
    expect(limitContext(full, aiPolicy({ permissions: { planner: [] } }), "planner")).toEqual({ user: 1, now: 1 });
    expect(describeContext(only)).toBe("1 task, 1 memory");
  });

  test("ignores permissions that no longer exist", () => {
    expect(aiPolicy({ permissions: { relationship: ["read", "send", "spend"] } }).permissions.relationship).toEqual(["read"]);
  });
});

test("Private Mode stops every AI endpoint on the server", async ({ context }) => {
  await account(context, { privateMode: true });
  const post = (url: string, data: object) => context.request.post(url, { headers, data });
  const replies = await Promise.all([
    post("/api/chat", { messages: [{ role: "user", text: "hi" }], context: {} }),
    run(context),
    post("/api/plan", { title: "a", area: "b", due: "c" }),
    post("/api/capture", { text: "a" }),
    post("/api/memory/search", { q: "tea" }),
  ]);
  expect(replies.map((r) => r.status())).toEqual([503, 503, 503, 503, 503]);

  const file = await context.request.post("/api/uploads", { headers, multipart: { file: { name: "a.png", mimeType: "image/png", buffer: Buffer.from("x") } } });
  expect((await file.json()).read).toBe(false);
  expect(await audit(context)).toEqual([]);
});

test("turning on Private Mode in the app stops AI replies at once", async ({ context, page }) => {
  await account(context);
  await page.goto("/privacy");
  await page.getByRole("switch", { name: "Private Mode" }).click();
  await page.goto("/");
  const sent: string[] = [];
  page.on("request", (r) => r.url().includes("/api/chat") && sent.push(r.url()));
  await ask(page, "hello");
  await expect(chat(page)).toContainText("Private Mode: built-in replies");
  await expect(page.getByRole("button", { name: "Send" })).toBeVisible();
  expect(sent).toEqual([]);
  expect((await saved(context)).state.privateMode).toBe(true);
});

test("the audit log says what each request read", async ({ context, page }) => {
  await account(context, { privacy: { aiMemories: "none", aiGoogle: false, retention: 0 } });
  expect((await run(context, { priorities: [{}, {}], memories: [{}], unreadEmail: [{}] })).status()).toBe(200);
  expect((await audit(context))[0]).toMatchObject({ who: "Planner", what: 'read 2 tasks for "Plan my week"' });
  await page.goto("/privacy");
  await expect(page.locator("main")).toContainText('read 2 tasks for "Plan my week"');
});

test("an agent without read access gets no workspace data", async ({ context }) => {
  await account(context, { permissions: { planner: ["write"] } });
  await run(context, { priorities: [{}] });
  expect((await audit(context))[0].what).toContain("no workspace data");
});

test("paused agents are refused by the server", async ({ context }) => {
  await account(context, { online: false });
  expect((await run(context)).status()).toBe(409);
});

test("with memories off, none are sent for search and stored ones are removed", async ({ context }) => {
  const memory = { id: "m1", title: "Sam prefers green tea", detail: "", type: "note", area: "Work", daysAgo: 0, at: Date.now() };
  const email = await account(context, { memories: [memory] });
  const search = () => context.request.post("/api/memory/search", { headers, data: { q: "green tea" } });
  const vectors = () => sql(`select 1 from memory_vector v join "user" u on u.id = v."userId" where u.email = $1`, [email]);
  expect((await (await search()).json()).matches).toHaveLength(1);
  expect(await vectors()).toHaveLength(1);

  const { state, version } = await saved(context);
  await context.request.put("/api/workspace", { headers, data: { state: { ...state, privacy: { aiMemories: "none", aiGoogle: false, retention: 0 } }, version } });
  expect((await search()).status()).toBe(503);
  await context.request.post("/api/chat", { headers, data: { messages: [{ role: "user", text: "green tea" }], context: {} } });
  await expect.poll(async () => (await vectors()).length).toBe(0);
});

const item = { id: "a1", title: "Plan my week", icon: "draft", priority: "High", agent: "planner", summary: "s", impact: "i", result: "Monday: deep work", tasks: ["Block Monday morning"] };

/** Both places an approval can be given have to say what it will do. */
async function review(page: Page, where: "page" | "dialog") {
  await page.goto(where === "page" ? "/actions" : "/");
  if (where === "page") return page.locator("main");
  await page.getByRole("button", { name: "Review", exact: true }).first().click();
  return page.getByRole("dialog");
}

test.describe("approving", () => {
  test("adds the tasks and saves the work, and can be undone", async ({ context, page }) => {
    await account(context, { actions: [item] });
    const dialog = await review(page, "page");
    await expect(dialog).toContainText("Approving adds 1 task to Today and saves this to AI Brain");
    await dialog.getByRole("button", { name: "Approve", exact: true }).click();
    await expect.poll(async () => (await saved(context)).state.priorities.map((p: any) => p.title)).toEqual(["Block Monday morning"]);
    expect((await saved(context)).state.memories).toHaveLength(1);

    await page.getByRole("button", { name: "Undo" }).click();
    await expect.poll(async () => (await saved(context)).state.priorities).toEqual([]);
    expect((await saved(context)).state).toMatchObject({ memories: [], history: [], actions: [{ id: "a1" }] });
  });

  test("only records the decision when the agent may not write", async ({ context, page }) => {
    await account(context, { actions: [item], permissions: { planner: ["read"] } });
    const dialog = await review(page, "dialog");
    await expect(dialog).toContainText("isn't allowed to change your workspace");
    await dialog.getByRole("button", { name: "Approve" }).click();
    await expect.poll(async () => (await saved(context)).state.actions).toEqual([]);
    expect((await saved(context)).state).toMatchObject({ priorities: [], memories: [] });
  });
});

test("an agent's work isn't saved before it's approved", async ({ context, page }) => {
  await account(context);
  await page.goto("/");
  await page.getByRole("button", { name: "Launch an Agent" }).click();
  await page.getByLabel(/What should/).fill("Plan my next week");
  await page.getByRole("button", { name: /^Launch / }).last().click();
  await expect(page.locator("#tour-actions")).toContainText("Plan my next week", { timeout: 15_000 });
  await expect.poll(async () => (await saved(context)).state.actions.length).toBe(1);
  expect((await saved(context)).state.memories).toEqual([]);
});

test("a workflow preview says it's a preview and changes nothing", async ({ context, page }) => {
  await account(context, { workflows: [{ id: "w", name: "VIP mail", trigger: "New email", steps: ["One"], enabled: true, runs: 0, lastRun: "Never" }] });
  await page.goto("/automations");
  await expect(page.locator("main")).toContainText("Workflows are a preview");
  const before = (await saved(context)).state.workflows;
  await page.getByRole("button", { name: "Preview steps" }).click();
  await expect(page.getByText("Preview finished. Nothing was changed.").first()).toBeVisible();
  await page.waitForTimeout(1200);
  expect((await saved(context)).state.workflows).toEqual(before);
});

test.describe("auto delete", () => {
  const old = (id: string, days: number, extra: object = {}) => ({ id, title: id, detail: "", type: "note", area: "Work", daysAgo: 0, at: Date.now() - days * DAY, ...extra });
  const memories = [old("old", 40), old("kept", 40, { pinned: true }), old("new", 5)];

  test("runs on the server for people who don't open the app", async ({ context, request }) => {
    await account(context, { memories, privacy: { aiMemories: "all", aiGoogle: false, retention: 30 } });
    const clean = (secret: string) => request.get("/api/cron/cleanup", { headers: { authorization: `Bearer ${secret}` } });
    expect((await clean("wrong")).status()).toBe(401);
    expect((await clean("test-cron-secret")).status()).toBe(200);
    expect((await saved(context)).state.memories.map((m: any) => m.id)).toEqual(["kept", "new"]);
    expect((await audit(context))[0]).toMatchObject({ who: "Auto delete", what: "removed 1 memory older than 30 days" });
  });

  test("is off by default, and asks before deleting anything", async ({ context, page }) => {
    await account(context, { memories });
    await page.goto("/privacy");
    const period = page.getByLabel("Auto delete period");
    await expect(period).toHaveValue("0");
    await period.selectOption("30");
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
    await expect(period).toHaveValue("0");
    await period.selectOption("30");
    await page.getByRole("dialog").getByRole("button", { name: "Delete and turn on" }).click();
    await expect.poll(async () => (await saved(context)).state.memories.map((m: any) => m.id)).toEqual(["kept", "new"]);
  });
});

test.describe("saving from two places", () => {
  test("keeps both sides' changes", () => {
    const base = { list: [{ id: "a", done: false }, { id: "b", done: false }], prefs: { x: 1, y: 1 } };
    const mine = { list: [{ id: "a", done: true }, { id: "b", done: false }, { id: "mine" }], prefs: { x: 2, y: 1 } };
    const theirs = { list: [{ id: "theirs" }, { id: "a", done: false }], prefs: { y: 2, x: 1 } };
    expect(mergeState(base, mine, theirs)).toEqual({ list: [{ id: "theirs" }, { id: "a", done: true }, { id: "mine" }], prefs: { x: 2, y: 2 } });
  });

  test("an edit survives its item being deleted elsewhere", () => {
    expect(mergeState({ l: [{ id: "a", t: 1 }] }, { l: [{ id: "a", t: 2 }] }, { l: [] })).toEqual({ l: [{ id: "a", t: 2 }] });
  });

  test("sending the same change twice is harmless", () => {
    const base = { l: [{ id: "a" }] };
    const { patch, base: from } = changes(base, { l: [{ id: "a" }, { id: "b" }] });
    const once = applyPatch(base, patch, from);
    expect(applyPatch(once, patch, from)).toEqual(once);
  });

  test("two open tabs keep each other's tasks", async ({ context, page }) => {
    await account(context);
    const other = await context.newPage();
    await Promise.all([page.goto("/planner"), other.goto("/planner")]);
    for (const [tab, task] of [[page, "From tab one"], [other, "From tab two"]] as const) {
      await tab.getByLabel("New task").fill(task);
      await tab.getByLabel("New task").press("Enter");
    }
    await expect.poll(async () => (await saved(context)).state.priorities.map((p: any) => p.title).sort()).toEqual(["From tab one", "From tab two"]);
    await other.close();
  });

  test("an edit saved as the page closes isn't lost to a newer version", async ({ context, page }) => {
    await account(context);
    await page.goto("/planner");
    await expect(page.getByLabel("New task")).toBeVisible();
    await page.waitForTimeout(1500);
    const { state, version } = await saved(context);
    await context.request.put("/api/workspace", { headers, data: { state: { ...state, priorities: [{ id: "x", title: "From my phone", done: false }] }, version } });

    await page.getByLabel("New task").fill("Last second");
    await page.getByLabel("New task").press("Enter");
    await page.goto("about:blank");
    await expect.poll(async () => (await saved(context)).state.priorities.map((p: any) => p.title).sort()).toEqual(["From my phone", "Last second"]);
  });
});

test("summaries follow either schedule", () => {
  const state = { prefs: { emailDigest: true, weeklyReview: true } };
  const at = (hour: number, weekday: number) => ({ date: "2026-12-06", hour, weekday });
  expect(dueSummaries(state, at(7, 2), false)).toEqual(["daily"]);
  expect(dueSummaries(state, at(8, 2), false)).toEqual([]);
  expect(dueSummaries(state, at(8, 2), true)).toEqual(["daily"]);
  expect(dueSummaries(state, at(3, 6), true)).toEqual(["daily", "weekly"]);
  expect(dueSummaries({}, at(7, 6), true)).toEqual([]);
});

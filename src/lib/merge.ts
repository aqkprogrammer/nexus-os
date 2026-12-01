type Json = unknown;
type Obj = Record<string, Json>;

const isObject = (v: Json): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/** Compares by value. The database returns keys in its own order, so comparing JSON text would see changes that aren't there. */
export function same(a: Json, b: Json): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => same(v, b[i]));
  if (!isObject(a) || !isObject(b)) return false;
  // A key set to undefined is dropped when saved, so it counts as missing.
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => same(a[k], b[k]));
}

const hasIds = (list: Json[]): list is (Obj & { id: string })[] => list.every((v) => isObject(v) && typeof v.id === "string");

function mergeLists(base: Json[], mine: Json[], theirs: Json[]): Json[] {
  if (!hasIds(base) || !hasIds(mine) || !hasIds(theirs)) return mine;
  const was = new Map(base.map((v) => [v.id, v]));
  const here = new Map(mine.map((v) => [v.id, v]));
  const there = new Map(theirs.map((v) => [v.id, v]));

  // Keeps this side's order. An item deleted on one side stays deleted, unless the other side edited it.
  const merged = mine.flatMap((v) => {
    const before = was.get(v.id);
    const other = there.get(v.id);
    if (other) return [before ? (mergeValue(before, v, other) as Obj) : v];
    return before && same(before, v) ? [] : [v];
  });
  const added = theirs.filter((v) => {
    if (here.has(v.id)) return false;
    const before = was.get(v.id);
    return !before || !same(before, v);
  });
  return [...added, ...merged];
}

/** Applies the values a page changed to the saved workspace, merging any that were also changed elsewhere since. */
export function applyPatch(saved: Obj, patch: Obj, base: Obj): Obj {
  return { ...saved, ...Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, mergeValue(base[k], v, saved[k])])) };
}

/** What changed since `base`, and what each of those values used to be. */
export function changes(base: Obj, mine: Obj) {
  const keys = Object.keys(mine).filter((k) => !same(base[k], mine[k]));
  const pick = (from: Obj) => Object.fromEntries(keys.map((k) => [k, from[k]]));
  return { patch: pick(mine), base: pick(base) };
}

function mergeValue(base: Json, mine: Json, theirs: Json): Json {
  if (same(base, mine)) return theirs;
  if (same(base, theirs) || same(mine, theirs)) return mine;
  if (Array.isArray(mine) && Array.isArray(theirs)) return mergeLists(Array.isArray(base) ? base : [], mine, theirs);
  if (isObject(mine) && isObject(theirs)) return mergeState(isObject(base) ? base : {}, mine, theirs);
  return mine;
}

/**
 * Combines two versions of a workspace that both started from `base`. Changes on either side are kept. Only when both
 * changed the very same value does one win, and it's the edit made here, because the user is looking at it.
 */
export function mergeState(base: Obj, mine: Obj, theirs: Obj): Obj {
  return Object.fromEntries([...new Set([...Object.keys(theirs), ...Object.keys(mine)])].map((k) => [k, mergeValue(base[k], mine[k], theirs[k])]));
}

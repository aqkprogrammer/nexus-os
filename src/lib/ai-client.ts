"use client";

import { useStore } from "./store";
import { saveWorkspace } from "./workspace-sync";

/**
 * Every AI request from the browser goes through here. Private Mode answers as if no AI were set up, so nothing leaves.
 * Saving first means a privacy setting changed a moment ago is already on the server, which enforces it too.
 */
export async function aiFetch(url: string, body: unknown, signal?: AbortSignal) {
  if (useStore.getState().privateMode) return new Response(null, { status: 503 });
  await saveWorkspace();
  return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
}

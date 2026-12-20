// The link to Toki, the game site Blocktown runs on: high scores, achievements, stats moments and shared cities.
// Outside Toki these do nothing (and sharing says so).
import meta from "../toki.json";

/** A city someone published on Toki, as Toki lists it. Names come from players: show them as plain text. */
export interface Creation { id: string; name: string; by: string; picture: string; remixOf: string | null; at: string; mine: boolean; data?: string }
export type ShareState = "ready" | "login" | "off";
interface TokiApi {
  score?: (points: number, board?: string) => void; achievement?: (id: string) => void; event?: (name: string) => void;
  share?: (c: { name: string; data: string; picture: string; remixOf: string | null }) => Promise<{ id: string }>;
  creations?: (o: { list: "new" | "friends" | "mine"; after?: string | null; limit?: number }) => Promise<{ items: Creation[]; next: string | null }>;
  creation?: (id: string) => Promise<Creation>;
  unshare?: (id: string) => Promise<boolean>;
  report?: (id: string) => Promise<boolean>;
  onCreation?: (fn: (id: string) => void) => void;
  onShare?: (fn: (state: ShareState) => void) => void;
  shareState?: ShareState | null;
}
const api = (): TokiApi | undefined => (window as unknown as { toki?: TokiApi }).toki;

export const insideToki = (() => { try { return window.parent !== window; } catch { return true; } })();

const SENT_KEY = "blocktown.sent";
let sent: Record<string, number> = {};
try { sent = JSON.parse(localStorage.getItem(SENT_KEY) ?? "{}") as Record<string, number>; } catch { sent = {}; }
const lastTime: Record<string, number> = {};

/** Sends a score to one of the game's lists ("" is the main one). Toki keeps each player's best, so only better scores are sent, and not too often. */
export function sendScore(board: string, value: number) {
  if (!isFinite(value) || value <= 0) return;
  const lower = board === "fast10k";
  const before = sent[board];
  if (before !== undefined && (lower ? value >= before : value <= before)) return;
  const now = Date.now();
  if (now - (lastTime[board] ?? 0) < 45000) return;
  lastTime[board] = now;
  sent[board] = value;
  try { localStorage.setItem(SENT_KEY, JSON.stringify(sent)); } catch { /* storage is full or off */ }
  const toki = api();
  if (!toki?.score) return;
  if (board) toki.score(value, board); else toki.score(value);
}

/** A moment for the game's stats page on Toki (counted once per player and day). */
export function sendEvent(name: string) {
  api()?.event?.(name);
}

export function sendAchievement(id: string) {
  api()?.achievement?.(id);
}

/** An achievement's name and icon, for the message shown when the game runs outside Toki. */
export function achievementInfo(id: string, lang: "en" | "de"): { name: string; icon: string } {
  const a = meta.achievements.find((x) => x.id === id);
  return a ? { name: lang === "de" ? a.name_de : a.name, icon: a.icon } : { name: id, icon: "🏅" };
}

// ------------------------------------------------------------------ cities shared on Toki

/** The short text key for why a Toki call failed (err.<code>). */
export function errorKey(err: unknown): string {
  const code = (err as { code?: string } | null)?.code;
  return "err." + (code && ["not_in_toki", "login", "off", "too_big", "limit", "name", "gone", "busy", "error"].includes(code) ? code : "error");
}
const notInToki = () => Object.assign(new Error("toki: not_in_toki"), { code: "not_in_toki" });

/** Can the player publish ("ready"), only look ("login"), or neither ("off")? Calls `fn` now and when it changes. */
export function onShareState(fn: (state: ShareState) => void) {
  const toki = api();
  if (!insideToki || !toki?.onShare) { fn("off"); return; }
  toki.onShare(fn);
}
/** Toki opened the game to show a creation: `fn` gets its id. */
export function onCreationOpened(fn: (id: string) => void) { api()?.onCreation?.(fn); }

export function shareCity(name: string, data: string, picture: string, remixOf: string | null): Promise<{ id: string }> {
  const toki = api();
  return toki?.share ? toki.share({ name, data, picture, remixOf }) : Promise.reject(notInToki());
}
export function listCities(list: "new" | "friends" | "mine", after: string | null): Promise<{ items: Creation[]; next: string | null }> {
  const toki = api();
  return toki?.creations ? toki.creations({ list, after, limit: 12 }) : Promise.reject(notInToki());
}
export function getCity(id: string): Promise<Creation> {
  const toki = api();
  return toki?.creation ? toki.creation(id) : Promise.reject(notInToki());
}
export function takeDownCity(id: string): Promise<boolean> {
  const toki = api();
  return toki?.unshare ? toki.unshare(id) : Promise.reject(notInToki());
}
export function reportCity(id: string): Promise<boolean> {
  const toki = api();
  return toki?.report ? toki.report(id) : Promise.reject(notInToki());
}

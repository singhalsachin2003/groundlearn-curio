// Shell state: players, coins and hearts, settings, and the per-player copies of each
// world's save. Everything the app must keep lives under keys that start with "gl:",
// which the native app mirrors to its own storage.
import type { Band, WorldId } from './labs';
import { WORLD_SAVE_KEY } from './labs';
import type { Lang } from './i18n';

export interface Profile {
  id: string;
  name: string;
  avatar: string;
  band: Band;
  coins: number;
  hearts: number;
  /** When the hearts count was last brought up to date. */
  heartTs: number;
  adDay: string;
  adCount: number;
  /** Best stars per "lab:level" already rewarded (0 when the level has no stars). */
  levels: Record<string, number>;
  /** "lab:item" discoveries already rewarded. */
  disc: string[];
  created: number;
  /** Today's Curio of the day (see daily.ts). */
  daily?: { day: string; lab: string; done: boolean };
  /** Recent Curio-of-the-day labs, oldest first, so new days pick something else. */
  dailyPast?: string[];
  /** Labs whose worked example the player has already seen. */
  ex?: string[];
  /** Daily treasure chest: the day it was last opened and how many have been opened. */
  chestDay?: string;
  chestN?: number;
  /** How many island decorations the player has already been shown arriving (see GROWTH in island.ts). */
  grown?: number;
  /** True once Sheru has said hello. */
  met?: boolean;
  /** Sheru's wardrobe: what the player owns and what he wears now. */
  wearOwn?: string[];
  wear?: { hat?: string; face?: string; neck?: string };
  /** The week (see weekId) whose weekend mystery lab has been unwrapped. */
  mystWeek?: string;
  /** Opt-in "double my coins" ads watched today (capped by RULES.doubleAdsPerDay). */
  dblDay?: string;
  dblN?: number;
  /** Quiz answers per subject: [right, total]. Feeds the parent report. */
  quiz?: Record<string, [number, number]>;
}

export interface Shell {
  profiles: Profile[];
  active: string | null;
  lang: Lang;
  sound: boolean;
  /** Read-aloud voice in the Explorer labs. Missing means on. */
  voice?: boolean;
  /** Gentle music on the island hub. Missing means on. */
  music?: boolean;
  adsForHearts: boolean;
  adFree: boolean;
  /** When Ad-free comes from a promo code, the moment it ends (ms since 1970); 0 or missing = owned for good. */
  adFreeUntil?: number;
  /** Offline play used today by a free player (offline.ts): the day, and seconds used. */
  offDay?: string;
  offSec?: number;
  seenRules?: boolean;
  /** 'given' or 'skipped' once a grown-up has answered the email question (the address itself is never kept on the device). */
  parentEmail?: 'given' | 'skipped';
  /** When the free 7-day trial ends (ms since 1970), as the store reports it; 0 or missing = never started. iOS only. */
  trialEnd?: number;
  /** Store rating prompts asked for so far, and when the last one was (ms since 1970). */
  reviewAsks?: number;
  reviewAt?: number;
}

/** Tunable numbers from the plan. Change here, nowhere else. */
export const RULES = {
  /** Free players without internet get this much play a day (seconds), then are asked to reconnect. */
  offlineGraceSec: 600,
  maxHearts: 5,
  refillMin: 20,
  refillMinAdFree: 10,
  heartCost: 150,
  adHeartsPerDay: 5,
  /** Hints: a few free each day, then an optional rewarded ad (never needed: hints stay free once the ad cap is hit or ads are off). */
  freeHintsPerDay: 3,
  adHintsPerDay: 10,
  /** Opt-in "double my coins" ads (level rewards and the daily chest) per child per day. */
  doubleAdsPerDay: 5,
  /** A level's reward must be at least this many coins before the double offer appears. */
  doubleMin: 20,
  coins: { correct: 10, level: 20, star: 5, discovery: 15, daily: 10, mystery: 20 },
  /** Daily treasure chest: coins for chest 1 to 7, then the week repeats. Always shown up front, never random. */
  chest: [15, 15, 25, 20, 20, 30, 60],
  /** Full-screen ads, same limits on every platform (iOS was lighter until 22 Dec 2026): none in the first 3 minutes,
   * at least `gapSec` apart (`levelGapSec` after a finished level), at most `maxPerSession`. iOS still has no banner and
   * no double-coins ad. */
  ads: { quietStartSec: 180, gapSec: 180, levelGapSec: 150, maxPerSession: 8 },
  /** Free version (iOS until the island is unlocked or during the trial): levels per lab, and discoveries per discovery lab. */
  /** Store rating prompt: only once the players on this device have finished this many levels in all, at most
   * this many times ever, this many days apart, and only when a grown-up opens Parent Corner (behind the parent check). */
  review: { minLevels: 8, maxAsks: 3, gapDays: 120 },
  freeLevels: 2,
  freeFinds: 5,
};

const SHELL_KEY = 'gl:shell';
const slotKey = (pid: string, world: WorldId) => `gl:p:${pid}:${world}`;

let listeners: (() => void)[] = [];
export function onSave(fn: () => void) { listeners.push(fn); }
function changed() { listeners.forEach(f => f()); }

export function readJSON<T>(k: string, d: T): T {
  try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; }
}
function writeRaw(k: string, v: string | null) {
  try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage full or blocked */ }
}

// The native app hands over its saved copy before any script runs.
const handed = (window as unknown as { __CURIO_SAVE?: Record<string, string> }).__CURIO_SAVE;
if (handed) Object.entries(handed).forEach(([k, v]) => { if (k.startsWith('gl:')) writeRaw(k, v); });

const blank: Shell = { profiles: [], active: null, lang: 'en', sound: true, adsForHearts: true, adFree: false };
export const S: Shell = Object.assign({}, blank, readJSON<Partial<Shell>>(SHELL_KEY, {}));
if (!Array.isArray(S.profiles)) S.profiles = [];

export function saveShell() { writeRaw(SHELL_KEY, JSON.stringify(S)); changed(); }

export function active(): Profile | null { return S.profiles.find(p => p.id === S.active) || null; }

export function addProfile(name: string, avatar: string, band: Band): Profile {
  const p: Profile = { id: Math.random().toString(36).slice(2, 10), name: name.trim().slice(0, 20), avatar, band, coins: 0, hearts: RULES.maxHearts, heartTs: Date.now(), adDay: '', adCount: 0, levels: {}, disc: [], created: Date.now() };
  S.profiles.push(p); S.active = p.id; saveShell(); return p;
}
/** Wipe a player's progress (levels, stars, discoveries, coins) and refill hearts. Name, avatar and age band stay. */
export function resetProgress(p: Profile) {
  (['colour', 'inventor', 'tinkerer', 'explorer', 'inventor2'] as WorldId[]).forEach(w => writeRaw(slotKey(p.id, w), null));
  p.coins = 0; p.levels = {}; p.disc = []; p.hearts = RULES.maxHearts; p.heartTs = Date.now(); p.adDay = ''; p.adCount = 0;
  delete (p as { badges?: unknown }).badges; delete (p as { stickers?: unknown }).stickers;
  delete (p as { daily?: unknown }).daily; delete p.dailyPast; delete (p as { ex?: unknown }).ex; delete p.grown; delete p.wearOwn; delete p.wear; delete p.mystWeek;
  saveShell();
}
export function removeProfile(id: string) {
  S.profiles = S.profiles.filter(p => p.id !== id);
  (['colour', 'inventor', 'tinkerer', 'explorer', 'inventor2'] as WorldId[]).forEach(w => writeRaw(slotKey(id, w), null));
  if (S.active === id) S.active = S.profiles[0]?.id ?? null;
  saveShell();
}

/* ---------- World saves, one copy per player ---------- */
export function readSlot(pid: string, world: WorldId): Record<string, unknown> | null {
  return readJSON<Record<string, unknown> | null>(slotKey(pid, world), null);
}
/** Copy a player's save into the key the world reads, adjusted for this visit. */
export function loadWorldSave(pid: string, world: WorldId, patch: Record<string, unknown>) {
  const data = Object.assign({}, readSlot(pid, world) || {}, patch);
  writeRaw(WORLD_SAVE_KEY[world], JSON.stringify(data));
}
/** Keep the player's copy in step with what the world just wrote. */
export function storeWorldSave(pid: string, world: WorldId, raw: string | null) {
  if (raw === null) return;
  writeRaw(slotKey(pid, world), raw); changed();
}

/* ---------- Hearts ---------- */
function refillMs() { return (S.adFree ? RULES.refillMinAdFree : RULES.refillMin) * 60_000; }
/** Bring hearts up to date with the time that has passed. */
export function regen(p: Profile, now = Date.now()) {
  if (p.hearts >= RULES.maxHearts) { p.heartTs = now; return; }
  const n = Math.floor((now - p.heartTs) / refillMs());
  if (n > 0) {
    p.hearts = Math.min(RULES.maxHearts, p.hearts + n);
    p.heartTs = p.hearts >= RULES.maxHearts ? now : p.heartTs + n * refillMs();
  }
}
export function msToNextHeart(p: Profile, now = Date.now()) {
  if (p.hearts >= RULES.maxHearts) return 0;
  return Math.max(0, p.heartTs + refillMs() - now);
}
export function loseHeart(p: Profile) {
  regen(p);
  if (p.hearts >= RULES.maxHearts) p.heartTs = Date.now();
  p.hearts = Math.max(0, p.hearts - 1); saveShell();
}
export function gainHeart(p: Profile) {
  regen(p); p.hearts = Math.min(RULES.maxHearts, p.hearts + 1);
  if (p.hearts >= RULES.maxHearts) p.heartTs = Date.now();
  saveShell();
}
export function buyHeart(p: Profile): boolean {
  regen(p);
  if (p.coins < RULES.heartCost || p.hearts >= RULES.maxHearts) return false;
  p.coins -= RULES.heartCost; gainHeart(p); return true;
}
const today = () => new Date().toISOString().slice(0, 10);
export function adHeartsLeft(p: Profile) { return p.adDay === today() ? Math.max(0, RULES.adHeartsPerDay - p.adCount) : RULES.adHeartsPerDay; }
export function countAdHeart(p: Profile) { if (p.adDay !== today()) { p.adDay = today(); p.adCount = 0; } p.adCount++; saveShell(); }

/* ---------- Coins ---------- */
export function addCoins(p: Profile, n: number) { p.coins += n; saveShell(); }

/** Snapshot of every "gl:" key, for the native app to keep. */
export function snapshot(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('gl:')) out[k] = localStorage.getItem(k) || ''; }
  } catch { /* ignore */ }
  return out;
}

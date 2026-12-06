// 資料模型與儲存：全部放在 localStorage 的一個 JSON 物件（key: shiny-hunter.v1）。
// { version, currentGame, customGames[], hunts: { "<gameId>:<dex>": Hunt } }
import { GAMES, DEFAULT_GAME, CUSTOM_GEN } from './games.js';

const KEY = 'shiny-hunter.v1';
const blank = () => ({ version: 1, currentGame: DEFAULT_GAME, customGames: [], hunts: {} });

let state = blank();
let saveTimer = 0;
let persistAsked = false;
let storageOK = true;

// ───────── 小工具 ─────────
const int = (v) => Math.max(0, Math.floor(Number(v)) || 0);
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const huntKey = (game, dex) => `${game}:${dex}`;

// 把任意資料整理成合法的資料（載入與匯入都用它）；格式不對會丟出錯誤
function normalize(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('不是有效的備份檔');
  if (typeof d.hunts !== 'object' || d.hunts === null || Array.isArray(d.hunts)) throw new Error('備份檔裡找不到計數資料');
  const out = blank();
  out.customGames = (Array.isArray(d.customGames) ? d.customGames : [])
    .filter((g) => g && typeof g.id === 'string' && typeof g.zh === 'string')
    .map((g) => ({ id: g.id, zh: g.zh.slice(0, 40), en: '', gen: CUSTOM_GEN, odds: g.odds ? Math.max(1, int(g.odds)) || null : null, maxDex: 1025, custom: true }));
  for (const [k, h] of Object.entries(d.hunts)) {
    if (!h || typeof h !== 'object') continue;
    const dex = int(h.dex), game = String(h.game || '');
    if (!dex || !game || k !== huntKey(game, dex)) continue;
    const days = {};
    for (const [day, n] of Object.entries(h.days && typeof h.days === 'object' ? h.days : {})) if (/^\d{4}-\d{2}-\d{2}$/.test(day) && int(n) > 0) days[day] = int(n);
    out.hunts[k] = {
      game, dex, count: int(h.count), chain: int(h.chain), maxChain: Math.max(int(h.maxChain), int(h.chain)),
      startedAt: int(h.startedAt) || null, updatedAt: int(h.updatedAt) || 0, days,
      finds: (Array.isArray(h.finds) ? h.finds : []).filter((f) => f && typeof f === 'object').map((f) => ({ at: int(f.at), count: int(f.count), chain: int(f.chain) })),
    };
  }
  out.currentGame = typeof d.currentGame === 'string' ? d.currentGame : DEFAULT_GAME;
  const ids = new Set([...GAMES, ...out.customGames].map((g) => g.id));
  if (!ids.has(out.currentGame)) out.currentGame = DEFAULT_GAME;
  return out;
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = normalize(JSON.parse(raw));
  } catch (e) {
    console.warn('讀取資料失敗，改用空白資料', e);
    state = blank();
  }
  return state;
}

// ───────── 儲存 ─────────
function writeNow() {
  clearTimeout(saveTimer);
  saveTimer = 0;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    storageOK = true;
  } catch (e) {
    storageOK = false;
    console.warn('儲存失敗', e);
  }
}
export const flush = () => { if (saveTimer) writeNow(); };
export const isStorageOK = () => storageOK;
function save() {
  if (!persistAsked) { persistAsked = true; navigator.storage?.persist?.().catch(() => {}); }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(writeNow, 250);
}
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

// ───────── 版本 ─────────
export const allGames = () => [...GAMES, ...state.customGames];
export const getGame = (id) => allGames().find((g) => g.id === id) || GAMES.find((g) => g.id === DEFAULT_GAME);
export const hasGame = (id) => allGames().some((g) => g.id === id);
export const currentGameId = () => state.currentGame;
export function setCurrentGame(id) { if (hasGame(id) && state.currentGame !== id) { state.currentGame = id; save(); } }

export function addCustomGame(zh, odds = 4096) {
  const g = { id: 'custom-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), zh: zh.trim().slice(0, 40), en: '', gen: CUSTOM_GEN, odds: odds || null, maxDex: 1025, custom: true };
  state.customGames.push(g);
  save();
  return g;
}
export function updateCustomGame(id, { zh, odds }) {
  const g = state.customGames.find((x) => x.id === id);
  if (!g) return;
  if (zh?.trim()) g.zh = zh.trim().slice(0, 40);
  if (odds !== undefined) g.odds = odds || null;
  save();
}
export function removeCustomGame(id) {
  state.customGames = state.customGames.filter((g) => g.id !== id);
  for (const k of Object.keys(state.hunts)) if (state.hunts[k].game === id) delete state.hunts[k];
  if (state.currentGame === id) state.currentGame = DEFAULT_GAME;
  save();
}

// ───────── 計數 ─────────
export const getHunt = (game, dex) => state.hunts[huntKey(game, dex)] || null;
export const huntsOf = (game) => Object.values(state.hunts).filter((h) => h.game === game);
export const allHunts = () => Object.values(state.hunts);

function ensure(game, dex) {
  const k = huntKey(game, dex);
  if (!state.hunts[k]) state.hunts[k] = { game, dex, count: 0, chain: 0, maxChain: 0, startedAt: null, updatedAt: 0, days: {}, finds: [] };
  return state.hunts[k];
}
const touch = (h) => { h.updatedAt = Date.now(); if (!h.startedAt) h.startedAt = h.updatedAt; };

// 復原堆疊只存在記憶體（這次開啟 App 期間）
const undoStack = [];
const clearUndo = (k) => { for (let i = undoStack.length - 1; i >= 0; i--) if (undoStack[i].key === k) undoStack.splice(i, 1); };
export const canUndo = (game, dex) => undoStack.some((e) => e.key === huntKey(game, dex)) || (getHunt(game, dex)?.count || 0) > 0;

// kind: 'chain'（連鎖 +1，同時全域 +1）或 'global'（只加全域）
export function tap(game, dex, kind) {
  const h = ensure(game, dex);
  const day = dayKey();
  undoStack.push({ key: huntKey(game, dex), kind, day, prevMax: h.maxChain });
  if (undoStack.length > 500) undoStack.shift();
  h.count++;
  if (kind === 'chain') { h.chain++; if (h.chain > h.maxChain) h.maxChain = h.chain; }
  h.days[day] = (h.days[day] || 0) + 1;
  touch(h);
  save();
  return h;
}

function decDay(h, day) {
  if (h.days[day] > 1) h.days[day]--; else delete h.days[day];
}
// 復原上一次點擊；沒有紀錄時退而求其次，全域 −1（不會低於 0）。回傳是否有變動
export function undo(game, dex) {
  const k = huntKey(game, dex);
  const h = state.hunts[k];
  if (!h) return false;
  let i = undoStack.length - 1;
  while (i >= 0 && undoStack[i].key !== k) i--;
  if (i >= 0) {
    const [e] = undoStack.splice(i, 1);
    h.count = Math.max(0, h.count - 1);
    if (e.kind === 'chain') { h.chain = Math.max(0, h.chain - 1); h.maxChain = e.prevMax; }
    decDay(h, e.day);
  } else if (h.count > 0) {
    h.count--;
    decDay(h, dayKey());
  } else return false;
  touch(h);
  save();
  return true;
}

export function setCount(game, dex, n) {
  const h = ensure(game, dex);
  clearUndo(huntKey(game, dex));
  h.count = int(n);
  touch(h);
  save();
}
export function setChain(game, dex, n) {
  const h = ensure(game, dex);
  clearUndo(huntKey(game, dex));
  h.chain = int(n);
  if (h.chain > h.maxChain) h.maxChain = h.chain;
  touch(h);
  save();
}
// 連鎖歸零；回傳舊資料給「復原」使用
export function resetChain(game, dex) {
  const h = ensure(game, dex);
  const snap = { chain: h.chain, maxChain: h.maxChain };
  clearUndo(huntKey(game, dex));
  h.chain = 0;
  touch(h);
  save();
  return snap;
}
export function restoreChain(game, dex, snap) {
  const h = ensure(game, dex);
  h.chain = snap.chain;
  h.maxChain = Math.max(h.maxChain, snap.maxChain);
  touch(h);
  save();
}
// 抓到色違：記錄下來，並把計數歸零開始下一輪
export function markFound(game, dex) {
  const h = ensure(game, dex);
  h.finds.push({ at: Date.now(), count: h.count, chain: h.chain });
  h.count = 0;
  h.chain = 0;
  h.startedAt = null;
  h.updatedAt = Date.now();
  clearUndo(huntKey(game, dex));
  save();
  return h;
}
export function deleteFind(game, dex, idx) {
  const h = getHunt(game, dex);
  if (!h || !h.finds[idx]) return;
  h.finds.splice(idx, 1);
  h.updatedAt = Date.now();
  save();
}
export function resetHunt(game, dex) {
  const h = getHunt(game, dex);
  if (!h) return;
  Object.assign(h, { count: 0, chain: 0, maxChain: 0, startedAt: null, days: {}, updatedAt: Date.now() });
  clearUndo(huntKey(game, dex));
  save();
}
export function deleteHunt(game, dex) {
  delete state.hunts[huntKey(game, dex)];
  clearUndo(huntKey(game, dex));
  save();
}

// ───────── 統計 ─────────
export const huntEncounters = (h) => h.count + h.finds.reduce((s, f) => s + f.count, 0);
export function gameStats(game) {
  const hs = huntsOf(game).filter((h) => h.count > 0 || h.finds.length);
  return {
    hunts: hs,
    encounters: hs.reduce((s, h) => s + huntEncounters(h), 0),
    shinies: hs.reduce((s, h) => s + h.finds.length, 0),
    active: hs.filter((h) => h.count > 0).length,
  };
}
export function totals() {
  const day = dayKey();
  const hs = allHunts();
  return {
    encounters: hs.reduce((s, h) => s + huntEncounters(h), 0),
    shinies: hs.reduce((s, h) => s + h.finds.length, 0),
    active: hs.filter((h) => h.count > 0).length,
    today: hs.reduce((s, h) => s + (h.days[day] || 0), 0),
  };
}
export function allFinds() {
  const out = [];
  for (const h of allHunts()) h.finds.forEach((f, idx) => out.push({ game: h.game, dex: h.dex, idx, ...f }));
  return out.sort((a, b) => b.at - a.at);
}
// 以 1/odds 計算，遇到 n 次至今出過色違的機率（0～1）
export const chanceOf = (odds, n) => (odds && n > 0 ? 1 - Math.pow(1 - 1 / odds, n) : 0);

// ───────── 備份 ─────────
export function exportBackup() {
  flush();
  const body = JSON.stringify({ app: 'shiny-hunter', exported: new Date().toISOString(), ...state }, null, 1);
  const blob = new Blob([body], { type: 'application/json' });
  const name = `shiny-hunter-backup-${dayKey().replaceAll('-', '')}.json`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return name;
}
// 讀檔並驗證，回傳整理好的資料與摘要（還沒取代現有資料）
export async function parseBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { throw new Error('檔案不是有效的 JSON'); }
  const next = normalize(data);
  const hs = Object.values(next.hunts);
  return { next, hunts: hs.length, finds: hs.reduce((s, h) => s + h.finds.length, 0), encounters: hs.reduce((s, h) => s + huntEncounters(h), 0) };
}
export function replaceData(next) {
  state = next;
  undoStack.length = 0;
  writeNow();
}

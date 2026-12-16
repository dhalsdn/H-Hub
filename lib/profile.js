// 개인 프로필: 이모지 아바타·배경색·상태 메시지·목표. 학년별 해시 prof:{학년}에 학번 → JSON으로 저장.
import { store } from "./store";

export const EMOJIS = ["🐶", "🐱", "🐻", "🐼", "🐨", "🐯", "🦁", "🐰", "🦊", "🐸", "🐧", "🐥", "🦄", "🐳", "🐬", "🦋", "🌸", "🌻", "🍀", "🔥", "⭐", "🌙", "⚡", "🎧", "📚", "✏️", "🏀", "⚽", "🎮", "🎸", "☕", "🍓"];
export const COLORS = ["#2563eb", "#7c3aed", "#db2777", "#dc2626", "#ea580c", "#ca8a04", "#16a34a", "#0891b2", "#475569"];

const cache = globalThis.__hhubProf || (globalThis.__hhubProf = new Map());
const TTL = 10 * 60 * 1000;

const parse = (v) => {
  if (v && typeof v === "object") return v;
  try { return JSON.parse(v); } catch { return null; }
};

export function cleanProfile(p = {}) {
  const one = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);
  return {
    emoji: EMOJIS.includes(p.emoji) ? p.emoji : null,
    color: COLORS.includes(p.color) ? p.color : COLORS[0],
    status: one(p.status, 40),
    goal: one(p.goal, 30),
  };
}

// 학년 전체 프로필 (10분 캐시)
export async function getProfiles(grade) {
  const hit = cache.get(grade);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  const raw = (await store.hgetall(`prof:${grade}`)) || {};
  const data = {};
  for (const [id, v] of Object.entries(raw)) { const p = parse(v); if (p) data[id] = cleanProfile(p); }
  cache.set(grade, { at: Date.now(), data });
  return data;
}

export async function saveProfile(user, input) {
  const p = cleanProfile(input);
  await store.hset(`prof:${user.grade}`, { [user.id]: JSON.stringify(p) });
  const hit = cache.get(user.grade);
  if (hit) hit.data[user.id] = p;
  return p;
}

export async function removeProfile(id, grade) {
  await store.hdel(`prof:${grade}`, id);
  cache.get(grade)?.data && delete cache.get(grade).data[id];
}

// 화면에 붙일 작은 정보 (아바타)
export function avatarOf(profiles, id) {
  const p = profiles[id];
  return { emoji: p?.emoji || null, color: p?.color || COLORS[0] };
}

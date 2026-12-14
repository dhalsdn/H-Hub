// 급식 = 직접 넣은 data/meals.json (우선) + NEIS 오픈 API (나머지 날짜)
import manual from "@/data/meals.json";
import { store } from "./store";
import { fetchMonth, hasNeisKey, schoolCode } from "./neis";

const mem = globalThis.__hhubMeals || (globalThis.__hhubMeals = new Map());
const FRESH_MS = 6 * 60 * 60 * 1000; // NEIS 결과는 6시간 동안 재사용
const RETRY_MS = 10 * 60 * 1000; // 실패하면 10분 뒤 다시 시도

async function neisMonth(month) {
  if (!hasNeisKey()) return { days: {}, status: "nokey" };
  const hit = mem.get(month);
  if (hit && Date.now() - hit.at < (hit.error ? RETRY_MS : FRESH_MS)) return hit;
  const saved = await store.get(`neis:${month}`).catch(() => null);
  if (saved?.at && Date.now() - saved.at < FRESH_MS) { mem.set(month, saved); return saved; }
  try {
    let code = await store.get("neis:school").catch(() => null);
    if (!code) { code = await schoolCode(); await store.set("neis:school", String(code)); }
    const days = await fetchMonth(month, String(code));
    const val = { at: Date.now(), days, status: "ok" };
    mem.set(month, val);
    await store.set(`neis:${month}`, val);
    return val;
  } catch (e) {
    // 실패하면 예전에 받아 둔 것이라도 보여준다
    const val = { at: Date.now(), days: saved?.days || {}, status: "error", error: String(e.message || e) };
    mem.set(month, val);
    return val;
  }
}

export async function monthMeals(month) {
  const neis = await neisMonth(month);
  const days = { ...neis.days };
  const notes = {};
  // data/meals.json에 적어 둔 날은 그날 전체를 직접 넣은 내용으로 쓴다 (방학식·면접일 같은 예외 포함)
  for (const [d, v] of Object.entries(manual)) {
    if (!d.startsWith(month) || typeof v !== "object") continue;
    const { note, ...meals } = v;
    days[d] = meals;
    if (note) notes[d] = note;
  }
  return { month, days, notes, source: neis.status, ...(neis.error ? { error: neis.error } : {}) };
}

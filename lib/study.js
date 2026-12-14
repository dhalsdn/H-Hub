// 공부 시간 기록. 시작·종료 시각은 서버 시계로 재서, 브라우저에서 시간을 조작해도 기록이 늘지 않는다.
import { store } from "./store";
import { dateKey, weekKey, prevDateKey } from "./time";

const MAX_SESSION_SEC = 6 * 60 * 60; // 한 번에 최대 6시간까지만 인정 (켜두고 잠든 경우 대비)
// 90분마다 "공부 중인가요?" 확인. 확인하지 않으면 마지막 확인 후 100분까지만 인정한다.
export const CHECK_EVERY_MIN = 90;
const CHECK_GRACE_MIN = 10;

export async function getRunning(id) {
  return await store.get(`running:${id}`); // { start, target } 또는 null
}

// target: 타이머 목표 초(스톱워치면 null)
export async function startStudy(id, target = null) {
  const running = await getRunning(id);
  if (running) return running;
  const now = Date.now();
  const session = { start: now, lastPing: now, target: target ? Math.min(Number(target), MAX_SESSION_SEC) : null };
  await store.set(`running:${id}`, session);
  return session;
}

// "공부 중이에요" 확인
export async function pingStudy(id) {
  const running = await getRunning(id);
  if (!running) return null;
  const session = { ...running, lastPing: Date.now() };
  await store.set(`running:${id}`, session);
  return session;
}

export async function stopStudy(id, grade) {
  const running = await getRunning(id);
  if (!running) return 0;
  await store.del(`running:${id}`);
  const lastPing = Number(running.lastPing || running.start);
  const end = Math.min(Date.now(), lastPing + (CHECK_EVERY_MIN + CHECK_GRACE_MIN) * 60000);
  let sec = Math.floor((end - running.start) / 1000);
  sec = Math.min(sec, running.target || MAX_SESSION_SEC);
  if (sec < 10) return 0; // 10초 미만은 기록 안 함
  const today = dateKey();
  await store.zincrby(`day:${today}:${grade}`, sec, id);
  await store.zincrby(`week:${weekKey()}:${grade}`, sec, id);
  await store.incrby(`total:${id}`, sec);
  await store.sadd(`days:${id}`, today);
  return sec;
}

export async function todaySeconds(id, grade) {
  return Number((await store.zscore(`day:${dateKey()}:${grade}`, id)) || 0);
}

export async function weekSeconds(id, grade) {
  return Number((await store.zscore(`week:${weekKey()}:${grade}`, id)) || 0);
}

// 오늘(또는 어제)까지 며칠 연속으로 공부했는지
export async function streak(id) {
  const days = new Set(await store.smembers(`days:${id}`));
  let key = dateKey();
  if (!days.has(key)) key = prevDateKey(key);
  let n = 0;
  while (days.has(key)) { n++; key = prevDateKey(key); }
  return n;
}

// period: "day" | "week"
export async function ranking(grade, period = "day", limit = 50) {
  const key = period === "week" ? `week:${weekKey()}:${grade}` : `day:${dateKey()}:${grade}`;
  const rows = await store.zrevrangeWithScores(key, limit);
  const out = [];
  for (const r of rows) {
    const u = await store.hgetall(`user:${r.member}`);
    out.push({ id: r.member, name: u?.name || "?", seconds: Number(r.score) });
  }
  return out;
}

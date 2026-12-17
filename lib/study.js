// 공부 시간 기록. 시작·종료 시각은 서버 시계로 재서, 브라우저에서 시간을 조작해도 기록이 늘지 않는다.
import { store } from "./store";
import { dateKey, weekKey, prevDateKey } from "./time";
import { sealId } from "./token";
import { getProfiles, avatarOf } from "./profile";

const MAX_SESSION_SEC = 6 * 60 * 60; // 한 번에 최대 6시간까지만 인정 (켜두고 잠든 경우 대비)
// 90분마다 "공부 중인가요?" 확인. 확인하지 않으면 마지막 확인 후 100분까지만 인정한다.
export const CHECK_EVERY_MIN = 90;
const CHECK_GRACE_MIN = 10;
export const SUBJECTS = ["국어", "수학", "영어", "사회", "과학", "한국사", "기타"];

export async function getRunning(id) {
  return await store.get(`running:${id}`); // { start, lastPing, target, subject, mode } 또는 null
}

// target: 타이머 목표 초(스톱워치면 null), subject: 과목, mode: "yaja" 등
export async function startStudy(id, target = null, subject = null, mode = null) {
  const running = await getRunning(id);
  if (running) return running;
  const now = Date.now();
  const session = {
    start: now, lastPing: now,
    target: target ? Math.max(60, Math.min(Number(target), MAX_SESSION_SEC)) : null,
    subject: SUBJECTS.includes(subject) ? subject : null,
    mode: mode === "yaja" ? "yaja" : null,
  };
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
  const week = weekKey();
  const subject = SUBJECTS.includes(running.subject) ? running.subject : "기타";
  await Promise.all([
    store.zincrby(`day:${today}:${grade}`, sec, id),
    store.zincrby(`week:${week}:${grade}`, sec, id),
    store.incrby(`total:${id}`, sec),
    store.sadd(`days:${id}`, today),
    store.hincrby(`hist:${id}`, today, sec), // 날짜별 기록 (그래프용)
    store.hincrby(`subj:${id}`, subject, sec), // 과목별 누적
    store.hincrby(`subjw:${id}:${week}`, subject, sec), // 과목별 이번 주
  ]);
  rankCache.delete(`score:day:${today}:${grade}`);
  rankCache.delete(`score:week:${week}:${grade}`);
  return sec;
}

export async function todaySeconds(id, grade) {
  return Number((await store.zscore(`day:${dateKey()}:${grade}`, id)) || 0);
}

export async function weekSeconds(id, grade) {
  return Number((await store.zscore(`week:${weekKey()}:${grade}`, id)) || 0);
}

// 오늘 학년 랭킹 순위 (없으면 null)
export async function myRank(id, grade) {
  const r = await store.zrevrank(`day:${dateKey()}:${grade}`, id);
  return r === null || r === undefined ? null : Number(r) + 1;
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

// 날짜별 기록. 예전 기록(hist가 생기기 전)은 한 번만 옮겨 온다.
export async function history(id, grade) {
  let hist = (await store.hgetall(`hist:${id}`)) || {};
  if (!hist.__done) {
    const days = await store.smembers(`days:${id}`);
    const missing = days.filter((d) => hist[d] === undefined);
    const scores = await Promise.all(missing.map((d) => store.zscore(`day:${d}:${grade}`, id)));
    const add = { __done: 1 };
    missing.forEach((d, i) => { if (scores[i]) add[d] = Number(scores[i]); });
    await store.hset(`hist:${id}`, add);
    hist = { ...hist, ...add };
  }
  const out = {};
  for (const [k, v] of Object.entries(hist)) if (/^\d{4}-\d{2}-\d{2}$/.test(k)) out[k] = Number(v);
  return out;
}

export async function subjects(id) {
  const [all, week] = await Promise.all([store.hgetall(`subj:${id}`), store.hgetall(`subjw:${id}:${weekKey()}`)]);
  const num = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, Number(v)]));
  return { all: num(all), week: num(week) };
}

// ---- 랭킹 ----
// 학생이 많아도 Redis 호출이 늘지 않도록 서버 메모리에 결과를 재사용한다.
//  - 점수: 2분, 이름 명단: 10분, 지난주 TOP3 배지: 1시간
const rankCache = globalThis.__hhubRankCache || (globalThis.__hhubRankCache = new Map());
const RANK_MS = 2 * 60 * 1000;
const NAMES_MS = 10 * 60 * 1000;
const BADGE_MS = 60 * 60 * 1000;

async function cached(key, ms, load) {
  const hit = rankCache.get(key);
  if (hit && Date.now() - hit.at < ms) return hit.data;
  const data = await load();
  rankCache.set(key, { at: Date.now(), data });
  return data;
}

// 학년 명단(학번 → 이름). 가입·접속할 때 채워진다. 랭킹에 이름을 붙이고 반별 인원을 셀 때 쓴다.
// 없는 반(7반 이상) 학번은 명단·랭킹에서 뺀다
const realClass = (id) => { const c = Number(String(id).slice(1, 3)); return c >= 1 && c <= 6; };

export async function getRoster(grade) {
  return cached(`names:${grade}`, NAMES_MS, async () => {
    const all = (await store.hgetall(`names:${grade}`)) || {};
    return Object.fromEntries(Object.entries(all).filter(([id]) => realClass(id)));
  });
}

export async function rosterName(grade, id) {
  const roster = await getRoster(grade);
  if (roster[id]) return String(roster[id]);
  const u = await store.hgetall(`user:${id}`);
  return u?.name ? String(u.name) : null;
}

// 명단에 없거나 이름이 바뀐 경우에만 저장한다
export async function rememberName(id, grade, name) {
  const roster = await getRoster(grade);
  if (roster[id] === String(name)) return;
  await store.hset(`names:${grade}`, { [id]: String(name) });
  roster[id] = String(name);
}

function lastWeekKey() {
  const d = new Date(weekKey() + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - 7);
  return d.toISOString().slice(0, 10);
}

async function gradeBoard(grade, period) {
  const key = period === "week" ? `week:${weekKey()}:${grade}` : `day:${dateKey()}:${grade}`;
  const [rows, roster, badge] = await Promise.all([
    cached(`score:${key}`, RANK_MS, () => store.zrevrangeWithScores(key, 1000)),
    getRoster(grade),
    cached(`badge:${lastWeekKey()}:${grade}`, BADGE_MS, async () => {
      const last = await store.zrevrangeWithScores(`week:${lastWeekKey()}:${grade}`, 3);
      const b = {};
      last.forEach((r, i) => { b[r.member] = ["👑", "🥈", "🥉"][i]; });
      return b;
    }),
  ]);
  // 명단에 이름이 없는 학생(이전 버전에서 가입)은 한 번만 찾아서 채운다
  const missing = rows.filter((r) => !roster[r.member] && realClass(r.member)).slice(0, 30);
  if (missing.length) {
    const users = await Promise.all(missing.map((r) => store.hgetall(`user:${r.member}`)));
    const fill = {};
    missing.forEach((r, i) => { if (users[i]?.name) fill[r.member] = String(users[i].name); });
    if (Object.keys(fill).length) { await store.hset(`names:${grade}`, fill); Object.assign(roster, fill); }
  }
  return { rows, roster, badge };
}

// 개인 랭킹 (학번 대신 응원용 암호 토큰만 내보낸다)
export async function ranking(grade, period, meId, limit = 50) {
  const [{ rows, roster, badge }, profiles] = await Promise.all([gradeBoard(grade, period), getProfiles(grade)]);
  return rows.filter((r) => roster[r.member]).slice(0, limit).map((r, i) => ({
    rank: i + 1, name: String(roster[r.member]), cls: Number(String(r.member).slice(1, 3)),
    seconds: Number(r.score), me: r.member === meId, badge: badge[r.member] || null,
    token: r.member === meId ? "me" : sealId(r.member),
    ...avatarOf(profiles, r.member),
  }));
}

// 반 대항: 반 전체 공부 시간 ÷ 가입한 학생 수
export async function classRanking(grade, period, myCls) {
  const { rows, roster } = await gradeBoard(grade, period);
  const cls = {};
  const get = (c) => (cls[c] ||= { cls: c, members: 0, active: 0, seconds: 0 });
  for (const id of Object.keys(roster)) get(Number(id.slice(1, 3))).members++;
  for (const r of rows) {
    if (!roster[r.member]) continue;
    const c = get(Number(String(r.member).slice(1, 3)));
    c.seconds += Number(r.score);
    if (Number(r.score) > 0) c.active++;
  }
  return Object.values(cls)
    .map((c) => ({ ...c, avg: c.members ? Math.round(c.seconds / c.members) : 0, me: c.cls === myCls }))
    .sort((a, b) => b.avg - a.avg)
    .map((c, i) => ({ ...c, rank: i + 1 }));
}

export function clearRankCache() { rankCache.clear(); }

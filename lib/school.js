// 화면에서 쓰는 시간표·급식 도우미 (브라우저에서 실행)
import timetable from "@/data/timetable.json";
import meals from "@/data/meals.json";

export const DAYS = ["월", "화", "수", "목", "금"];
export const MEAL_TYPES = ["조식", "중식", "석식"];
const KST = 9 * 3600 * 1000;

// 한국 시각 정보
export function kst(ms = Date.now()) {
  const d = new Date(ms + KST);
  return {
    date: d.toISOString().slice(0, 10),
    weekday: d.getUTCDay(), // 0=일
    minutes: d.getUTCHours() * 60 + d.getUTCMinutes(),
  };
}

export const toMin = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };

export function todayDayName(ms) {
  const w = kst(ms).weekday;
  return w >= 1 && w <= 5 ? DAYS[w - 1] : null;
}

export function classKey(user) { return `${user.grade}-${user.cls}`; }

export function hasTimetable(user) { return !!timetable.classes[classKey(user)]; }

// 내 반이 속한 선택과목 그룹 (없으면 null)
export function electiveGroup(user) {
  return timetable.electives.find((g) => g.grade === user.grade && g.classes.includes(user.cls)) || null;
}

// 선택과목 고른 것: { A: 0, B: 2, ... } (선택지 번호). 이 기기에 저장된다.
export function loadChoices(user) {
  try { return JSON.parse(localStorage.getItem(`hhub_elec_${user.grade}-${user.cls}`) || "{}"); } catch { return {}; }
}
export function saveChoices(user, choices) {
  localStorage.setItem(`hhub_elec_${user.grade}-${user.cls}`, JSON.stringify(choices));
}

// 해당 요일의 교시 목록 [{period,start,end,subject,teacher,room,block}]
export function lessons(user, dayName, choices = {}) {
  const list = timetable.classes[classKey(user)]?.[dayName] || [];
  const group = electiveGroup(user);
  return list.map((l, i) => {
    if (!l) return null;
    const base = { ...timetable.periods[i] };
    if (!l.block) return { ...base, ...l };
    const options = group?.blocks[l.block] || [];
    const pick = options.length === 1 ? options[0] : options[choices[l.block]];
    return pick
      ? { ...base, block: l.block, subject: pick.subject, room: pick.room }
      : { ...base, block: l.block, subject: `선택과목 ${l.block}`, unchosen: true, room: options.map((o) => o.subject).join(" / ") };
  }).filter(Boolean);
}

// 교시 + 매일 공통 일정(점심·청소·8교시·석식·야자)을 시간순으로
export function daySchedule(user, dayName, choices = {}) {
  const list = lessons(user, dayName, choices);
  if (!list.length) return list;
  const daily = (timetable.daily || []).map((d) => ({ ...d, subject: d.name, extra: true }));
  return [...list, ...daily].sort((a, b) => toMin(a.start) - toMin(b.start));
}

// 지금 진행 중인 수업과 다음 수업
export function classStatus(user, ms = Date.now(), choices = {}) {
  const day = todayDayName(ms);
  if (!day) return { current: null, next: null };
  const now = kst(ms).minutes;
  const list = daySchedule(user, day, choices).filter((l) => l.name !== "쉬는시간");
  return {
    current: list.find((l) => toMin(l.start) <= now && now < toMin(l.end)) || null,
    next: list.find((l) => toMin(l.start) > now) || null,
  };
}

export function mealsOn(date) { return meals[date] || null; }

// 급식이 없는 날 안내 문구
export function mealNote(date) {
  const w = new Date(date + "T00:00:00Z").getUTCDay();
  if (meals[date]?.note) return meals[date].note;
  if (w === 0 || w === 6) return "주말에는 급식이 없어요";
  return null;
}

// 시간대에 맞는 끼니: 1교시 전 조식, 점심시간 끝까지 중식, 그 뒤 석식
export function mealForNow(ms = Date.now()) {
  const m = kst(ms).minutes;
  if (m < 8 * 60 + 10) return "조식";
  if (m < 13 * 60 + 10) return "중식";
  return "석식";
}

export function shiftDate(date, days) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function formatDateKo(date) {
  const d = new Date(date + "T00:00:00Z");
  const w = "일월화수목금토"[d.getUTCDay()];
  return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${w}요일`;
}

export function hms(sec) {
  sec = Math.max(0, Math.floor(sec));
  const p = (n) => String(n).padStart(2, "0");
  return `${p(Math.floor(sec / 3600))}:${p(Math.floor((sec % 3600) / 60))}:${p(sec % 60)}`;
}

export function hm(sec) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h ? `${h}시간 ${m}분` : `${m}분`;
}

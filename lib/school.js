// 화면에서 쓰는 시간표·급식 도우미 (브라우저에서 실행)
import timetable from "@/data/timetable.json";
import meals from "@/data/meals.json";
import dday from "@/data/dday.json";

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
    seconds: d.getUTCSeconds(),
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

// 예전 버전에서 이 기기에 저장했던 선택과목 (서버로 옮길 때만 사용)
export function loadChoices(user) {
  try { return JSON.parse(localStorage.getItem(`hhub_elec_${user.grade}-${user.cls}`) || "{}"); } catch { return {}; }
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

// month: /api/meals 결과 (없으면 앱에 들어 있는 data/meals.json 사용)
export function mealsOn(date, month) {
  const d = month ? month.days?.[date] : meals[date];
  if (!d) return null;
  const { note, ...rest } = d;
  return Object.keys(rest).length ? rest : null;
}

// 급식이 없는 날 안내 문구
export function mealNote(date, month) {
  const w = new Date(date + "T00:00:00Z").getUTCDay();
  const note = month ? month.notes?.[date] : meals[date]?.note;
  if (note) return note;
  if (w === 0 || w === 6) return "주말에는 급식이 없어요";
  return null;
}

// 지금 보여줄 끼니: 1교시 전 조식, 점심시간 끝까지 중식, 석식시간 끝까지 석식, 그 뒤엔 내일 조식
export function mealTarget(ms = Date.now()) {
  const { date, minutes: m } = kst(ms);
  if (m < 8 * 60 + 10) return { date, type: "조식", label: "오늘 조식" };
  if (m < 13 * 60 + 10) return { date, type: "중식", label: "오늘 중식" };
  if (m < 18 * 60 + 20) return { date, type: "석식", label: "오늘 석식" };
  return { date: shiftDate(date, 1), type: "조식", label: "내일 조식" };
}
export const mealForNow = (ms) => mealTarget(ms).type;

// 수능 D-day (해당 학년 정보가 없으면 null)
export function ddayFor(user, ms = Date.now()) {
  const d = dday.grades[String(user.grade)];
  if (!d) return null;
  const today = new Date(kst(ms).date + "T00:00:00Z");
  const target = new Date(d.date + "T00:00:00Z");
  const days = Math.round((target - today) / 86400000);
  if (days < 0) return null;
  return { ...d, days, text: days === 0 ? "D-DAY" : `D-${days}` };
}

// 나만의 D-day 목록 → 남은 날짜 계산 (지난 건 빼고 가까운 순)
export function personalDdays(list, ms = Date.now()) {
  const today = new Date(kst(ms).date + "T00:00:00Z");
  return (list || [])
    .map((d) => {
      const days = Math.round((new Date(d.date + "T00:00:00Z") - today) / 86400000);
      return { ...d, days, text: days === 0 ? "D-DAY" : `D-${days}` };
    })
    .filter((d) => d.days >= 0)
    .sort((a, b) => a.days - b.days);
}

// 야자 모드: 지금부터 이번 차시 끝(20:00 또는 22:00)까지 남은 초. 야자 시간이 아니면 null
export function yajaTarget(ms = Date.now()) {
  const m = kst(ms).minutes;
  const sec = kst(ms).seconds || 0;
  if (m >= 18 * 60 && m < 20 * 60) return { end: "20:00", label: "야자 1차시", sec: (20 * 60 - m) * 60 - sec };
  if (m >= 20 * 60 && m < 22 * 60) return { end: "22:00", label: "야자 2차시", sec: (22 * 60 - m) * 60 - sec };
  return null;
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

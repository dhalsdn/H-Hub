"use client";
import { useEffect, useState } from "react";

export const SUBJECTS = ["국어", "수학", "영어", "사회", "과학", "한국사", "기타"];

// 마지막으로 고른 과목 (기기에 저장)
export function useSubject() {
  const [subject, setSubject] = useState(null);
  useEffect(() => { setSubject(localStorage.getItem("hhub_subject") || null); }, []);
  const save = (s) => { setSubject(s); if (s) localStorage.setItem("hhub_subject", s); else localStorage.removeItem("hhub_subject"); };
  return [subject, save];
}

// 한 달 급식 (/api/meals). 같은 달은 한 번만 불러온다.
const mealCache = new Map();
export function useMonthMeals(date) {
  const month = String(date).slice(0, 7);
  const [data, setData] = useState(() => mealCache.get(month)?.data || null);
  useEffect(() => {
    let alive = true;
    const hit = mealCache.get(month);
    if (hit?.data) { setData(hit.data); return; }
    setData(null);
    const p = hit?.promise || fetch(`/api/meals?month=${month}`).then((r) => r.json()).then((d) => {
      mealCache.set(month, { data: d }); return d;
    }).catch(() => { mealCache.delete(month); return null; });
    mealCache.set(month, { promise: p });
    p.then((d) => alive && setData(d));
    return () => { alive = false; };
  }, [month]);
  return data;
}

// 화면이 보일 때만 주기적으로 실행 (안 보는 탭은 서버를 부르지 않음)
export function useVisiblePoll(fn, ms, deps) {
  useEffect(() => {
    let alive = true;
    const run = () => { if (alive && !document.hidden) fn(() => alive); };
    run();
    const t = setInterval(run, ms);
    const vis = () => { if (!document.hidden) run(); };
    document.addEventListener("visibilitychange", vis);
    return () => { alive = false; clearInterval(t); document.removeEventListener("visibilitychange", vis); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

// 다크 모드: "system" | "light" | "dark"
export function useTheme() {
  const [theme, setTheme] = useState("system");
  useEffect(() => { setTheme(localStorage.getItem("hhub_theme") || "system"); }, []);
  const save = (t) => {
    setTheme(t);
    localStorage.setItem("hhub_theme", t);
    applyTheme(t);
  };
  return [theme, save];
}

export function applyTheme(t) {
  const dark = t === "dark" || (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

export async function postJSON(url, body) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return res.json().catch(() => ({}));
}

// 아이패드 같은 큰 화면을 가로로 들었을 때 = "wide" (globals.css의 같은 조건과 맞춤)
export const WIDE_QUERY = "(min-width: 900px) and (min-height: 600px) and (orientation: landscape)";
export function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(WIDE_QUERY);
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}

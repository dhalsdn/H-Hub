"use client";
import { useState } from "react";
import { DAYS, daySchedule, hasTimetable, kst, toMin, todayDayName } from "@/lib/school";
import useChoices from "./useChoices";

const COLORS = [
  ["#eff6ff", "#3b82f6"], ["#fef2f2", "#ef4444"], ["#f5f3ff", "#8b5cf6"], ["#ecfdf5", "#10b981"],
  ["#ecfeff", "#06b6d4"], ["#fdf2f8", "#ec4899"], ["#faf5ff", "#9333ea"], ["#eff6ff", "#2563eb"],
];

export default function Timetable({ me, now, go }) {
  const [choices] = useChoices(me.user);
  const today = todayDayName(now);
  const [day, setDay] = useState(today || "월");
  const list = daySchedule(me.user, day, choices);
  const needPick = list.some((l) => l.unchosen);
  const nowMin = kst(now).minutes;
  const isToday = day === today;

  return (
    <div className="page">
      <div className="title">시간표</div>
      <div className="subtitle">{me.user.grade}학년 {me.user.cls}반</div>

      <div className="days">
        {DAYS.map((d) => (
          <button key={d} className={day === d ? "on" : ""} onClick={() => setDay(d)}>
            {d}{d === today && <span className="today-dot" />}
          </button>
        ))}
      </div>

      {!hasTimetable(me.user) && <div className="empty">아직 우리 반 시간표가 등록되지 않았어요.</div>}
      {needPick && (
        <button className="pick-banner" onClick={() => go("my")}>
          선택과목을 아직 안 골랐어요. 마이페이지에서 고르면 시간표에 내 과목이 나와요 →
        </button>
      )}

      {list.map((l) => {
        const done = isToday && nowMin >= toMin(l.end);
        const live = isToday && nowMin >= toMin(l.start) && nowMin < toMin(l.end);
        if (l.extra) {
          return (
            <div key={l.start} className={`extra${done ? " done" : ""}${live ? " now" : ""}`}>
              <span className="ex-ic">{l.icon}</span>
              <span className="ex-name">{l.name}{live && <span className="live-tag">지금</span>}</span>
              <span className="ex-time">{l.start} – {l.end}</span>
            </div>
          );
        }
        const [bg, fg] = COLORS[(l.period - 1) % COLORS.length];
        return (
          <div key={l.period} className={`lesson${done ? " done" : ""}${live ? " now" : ""}`}>
            <div className="no" style={live ? { background: "#9333ea", color: "#fff" } : { background: bg, color: fg }}>{l.period}</div>
            <div>
              <div className="sub" style={live ? { color: "#9333ea" } : {}}>
                {l.subject}{l.block && !l.unchosen && <span className="blk">{l.block}</span>}{live && <span className="live-tag">진행 중</span>}
              </div>
              <div className="info">{l.unchosen ? l.room : [l.teacher && `${l.teacher} 선생님`, l.room].filter(Boolean).join(" · ")}</div>
            </div>
            <div className="time">{l.start}<small>{l.end}</small></div>
          </div>
        );
      })}
    </div>
  );
}

"use client";
import { useState } from "react";
import { DAYS, daySchedule, hasTimetable, kst, lessons, toMin, todayDayName } from "@/lib/school";
import timetable from "@/data/timetable.json";
import useChoices from "./useChoices";
import { useWide } from "./hooks";

const COLORS = [
  ["#eff6ff", "#3b82f6"], ["#fef2f2", "#ef4444"], ["#f5f3ff", "#8b5cf6"], ["#ecfdf5", "#10b981"],
  ["#ecfeff", "#06b6d4"], ["#fdf2f8", "#ec4899"], ["#faf5ff", "#9333ea"], ["#eff6ff", "#2563eb"],
];

export default function Timetable({ me, now, go }) {
  const [choices] = useChoices();
  const today = todayDayName(now);
  const [day, setDay] = useState(today || "월");
  const list = daySchedule(me.user, day, choices);
  const needPick = list.some((l) => l.unchosen);
  const nowMin = kst(now).minutes;
  const isToday = day === today;
  const wide = useWide();

  // 아이패드 가로: 한 주 시간표를 표로
  if (wide && hasTimetable(me.user)) {
    const week = Object.fromEntries(DAYS.map((d) => [d, Object.fromEntries(lessons(me.user, d, choices).map((l) => [l.period, l]))]));
    const anyUnchosen = DAYS.some((d) => Object.values(week[d]).some((l) => l.unchosen));
    const extras = daySchedule(me.user, today || "월", choices).filter((l) => l.extra);
    return (
      <div className="page">
        <div className="row between">
          <div>
            <div className="title">시간표</div>
            <div className="subtitle">{me.user.grade}학년 {me.user.cls}반 · 이번 주</div>
          </div>
        </div>
        {anyUnchosen && (
          <button className="pick-banner" style={{ marginTop: 16 }} onClick={() => go("my")}>
            선택과목을 아직 안 골랐어요. 마이페이지에서 고르면 시간표에 내 과목이 나와요 →
          </button>
        )}
        <div className="week">
          <div className="wk-head" />
          {DAYS.map((d) => <div key={d} className={`wk-head${d === today ? " today" : ""}`}>{d}</div>)}
          {timetable.periods.map((p, i) => {
            const period = i + 1;
            return [
              <div key={`p${period}`} className="wk-period"><b>{period}</b><small>{p.start}</small></div>,
              ...DAYS.map((d) => {
                const l = week[d][period];
                const live = d === today && l && nowMin >= toMin(l.start) && nowMin < toMin(l.end);
                const done = d === today && l && nowMin >= toMin(l.end);
                const [bg, fg] = COLORS[(period - 1) % COLORS.length];
                return (
                  <div key={d + period} className={`wk-cell${d === today ? " today" : ""}${live ? " now" : ""}${done ? " done" : ""}${l?.unchosen ? " unchosen" : ""}`}
                    style={l && !live && !l.unchosen ? { background: bg, borderColor: bg } : {}}>
                    {l ? (
                      <>
                        <div className="wk-sub" style={!live && !l.unchosen ? { color: fg } : {}}>{l.unchosen ? `선택 ${l.block}` : l.subject}</div>
                        <div className="wk-info">{l.unchosen ? "과목 고르기" : [l.teacher, l.room].filter(Boolean).join(" · ")}</div>
                      </>
                    ) : null}
                  </div>
                );
              }),
            ];
          })}
        </div>
        <div className="wk-extras">
          {extras.map((l) => {
            const live = today && nowMin >= toMin(l.start) && nowMin < toMin(l.end);
            return (
              <div key={l.start} className={`wk-extra${live ? " now" : ""}`}>
                <span>{l.icon}</span><b>{l.name}</b><small>{l.start}–{l.end}</small>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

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
              <span className="ex-name">{live && <span className="live-dot" />}{l.name}</span>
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

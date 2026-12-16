"use client";
import { useEffect, useState } from "react";
import { useRanking } from "./Ranking";
import { classStatus, ddayFor, formatDateKo, hasTimetable, hms, hm, kst, mealNote, mealsOn, mealTarget, personalDdays, yajaTarget } from "@/lib/school";
import useChoices from "./useChoices";
import SubjectPicker from "./SubjectPicker";
import { useMonthMeals, useSubject, useWide } from "./hooks";
import { SongCard } from "./Song";
import { Avatar } from "./Profile";

export function useGoal() {
  const [goal, setGoal] = useState(180);
  useEffect(() => { const g = Number(localStorage.getItem("hhub_goal")); if (g) setGoal(g); }, []);
  const save = (m) => { setGoal(m); localStorage.setItem("hhub_goal", String(m)); };
  return [goal, save];
}

export default function Home({ me, now, running, elapsed, start, stop, rankKey, go, toast }) {
  const [goal] = useGoal();
  const total = me.today + elapsed; // 오늘 기록 + 지금 재는 중인 시간
  const [choices] = useChoices();
  const { current, next } = classStatus(me.user, now, choices);
  const mt = mealTarget(now);
  const month = useMonthMeals(mt.date);
  const meal = mealsOn(mt.date, month)?.[mt.type];
  const note = mealNote(mt.date, month);
  const dday = ddayFor(me.user, now);
  const mine = personalDdays(me.ddays, now).slice(0, 3);
  const [subject, setSubject] = useSubject();
  const yaja = yajaTarget(now);
  const today = kst(now).date;
  const events = (me.board?.events || []).filter((e) => e.date >= today).slice(0, 3);
  const notice = me.board?.notice;
  const [hidden, setHidden] = useState(null);
  useEffect(() => { setHidden(localStorage.getItem("hhub_notice_seen")); }, []);
  const hideNotice = () => { localStorage.setItem("hhub_notice_seen", String(notice.at)); setHidden(String(notice.at)); };
  const rank = useRanking("day", rankKey);
  const pct = Math.min(100, (total / 60 / goal) * 100);
  const wide = useWide(); // 아이패드 가로: 2단 배치

  return (
    <div className="page">
      <div className="row between">
        <div>
          <div className="title" style={{ fontSize: 34 }}>H-Hub</div>
          <div className="subtitle" style={{ fontSize: 17, color: "#64748b" }}>안녕, {me.user.name} 👋</div>
        </div>
        <Avatar emoji={me.profile?.emoji} photo={me.profile?.photo} color={me.profile?.color} name={me.user.name} onClick={() => go("my")} />
      </div>

      <div className="home-cols">
      <div className="col">
      {notice && hidden !== String(notice.at) && (
        <div className="notice">
          <span>📢</span>
          <div style={{ flex: 1 }}>{notice.text}</div>
          <button onClick={hideNotice} aria-label="공지 닫기">✕</button>
        </div>
      )}

      {dday && (
        <div className="dday">
          <div>
            <div className="dday-label">{dday.label}</div>
            <div className="dday-date">{formatDateKo(dday.date)}</div>
          </div>
          <div className="dday-num">{dday.text}</div>
        </div>
      )}
      {mine.length > 0 && (
        <div className="my-ddays">
          {mine.map((d, i) => (
            <div key={i} className="my-dday" onClick={() => go("my")}>
              <span>{d.label}</span><b>{d.text}</b>
            </div>
          ))}
        </div>
      )}

      <div className="study-card">
        <div className="study-label">
          <span className={`dot${running ? " live" : ""}`} />
          {running ? (running.mode === "yaja" ? "야자 모드로 공부 중 🌙" : running.target ? "타이머로 공부 중" : "공부 중") : "오늘 공부"}
          {running?.subject && <span className="subj-tag">{running.subject}</span>}
        </div>
        <div className="study-time">{hms(total)}</div>
        {running ? (
          <button className="study-btn stop" onClick={() => stop()}>공부 종료</button>
        ) : (
          <>
            <SubjectPicker value={subject} onChange={setSubject} dark />
            <button className="study-btn" onClick={() => start(null, subject)}>공부 시작</button>
            {yaja && (
              <button className="study-btn yaja" onClick={() => start(yaja.sec, subject, "yaja")}>
                🌙 야자 모드 · {yaja.end}까지
              </button>
            )}
          </>
        )}
        <div className="goal">
          오늘 목표 {hm(goal * 60)} · {Math.floor(pct)}%
          <div className="goal-bar"><div style={{ width: `${pct}%` }} /></div>
        </div>
        {me.cheers?.today > 0 && <div className="cheer-got">🔥 오늘 친구 {me.cheers.today}명이 응원했어요</div>}
      </div>
      {wide && <SongCard song={me.board?.song} toast={toast} />}
      </div>

      <div className="col">

      <div className="card" style={{ marginTop: 18, cursor: "pointer" }} onClick={() => go("meal")}>
        <div className="row between">
          <div className="card-label"><span className="icon-chip" style={{ background: "#fef3c7" }}>🍱</span>{mt.label}</div>
          <span className="muted">›</span>
        </div>
        {meal ? (
          <>
            <ul className="bullet-list">{meal.menu.slice(0, 3).map((m) => <li key={m}>{m}</li>)}</ul>
            {meal.menu.length > 3 && <div className="more">외 {meal.menu.length - 3}개 더보기</div>}
          </>
        ) : <div className="muted" style={{ marginTop: 14 }}>{note || `${mt.label} 정보가 없어요`}</div>}
      </div>

      <div className="grid2">
        <div className="card" style={{ cursor: "pointer" }} onClick={() => go("table")}>
          <div className="card-label"><span className="icon-chip" style={{ background: "#eff6ff" }}>{(current || next)?.icon || "📚"}</span>{current ? "지금" : "다음 일정"}</div>
          {(current || next) ? (
            <>
              <div className="big-subject" style={{ fontSize: (current || next).subject.length > 9 ? 16 : (current || next).subject.length > 6 ? 18 : 22 }}>{(current || next).subject}</div>
              <div className="muted" style={{ marginTop: 6, fontSize: 16 }}>{(current || next).start} ~ {(current || next).end}</div>
              <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{(current || next).room}</div>
            </>
          ) : (
            <div className="muted" style={{ marginTop: 16, fontSize: 15 }}>
              {hasTimetable(me.user) ? "오늘 일정 끝! 🎉" : "시간표 준비 중"}
            </div>
          )}
        </div>
        <div className="card" style={{ cursor: "pointer" }} onClick={() => go("timer")}>
          <div className="card-label"><span className="icon-chip" style={{ background: "#fef9c3" }}>🏆</span>학년 TOP3</div>
          <ol className="top3">
            {(rank?.rows || []).slice(0, 3).map((r) => (
              <li key={r.rank}>
                <b style={{ color: ["#f59e0b", "#94a3b8", "#b45309"][r.rank - 1] }}>{r.rank}</b>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.name}</span>
              </li>
            ))}
            {rank && rank.rows.length === 0 && <li className="muted" style={{ fontSize: 14 }}>아직 기록 없음</li>}
          </ol>
        </div>
      </div>

      {!wide && <SongCard song={me.board?.song} toast={toast} />}

      {events.length > 0 && (
        <div className="card" style={{ marginTop: 14 }}>
          <div className="card-label"><span className="icon-chip" style={{ background: "#f0fdf4" }}>📅</span>다가오는 일정</div>
          <ul className="events">
            {events.map((e, i) => {
              const left = Math.round((new Date(e.date + "T00:00:00Z") - new Date(today + "T00:00:00Z")) / 86400000);
              return (
                <li key={i}>
                  <span className="ev-date">{formatDateKo(e.date).replace(/^\d+년 /, "").replace("요일", "")}</span>
                  <span className="ev-title">{e.title}</span>
                  <span className="ev-left">{left === 0 ? "오늘" : `D-${left}`}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      </div>
      </div>
    </div>
  );
}

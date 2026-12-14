"use client";
import { useState } from "react";
import { MEAL_TYPES, formatDateKo, kst, mealNote, mealsOn, mealTarget, shiftDate } from "@/lib/school";

export default function Meal({ now }) {
  const [date, setDate] = useState(mealTarget(now).date);
  const [type, setType] = useState(mealTarget(now).type);
  const day = mealsOn(date);
  const meal = day?.[type];
  const isToday = date === kst(now).date;
  const note = mealNote(date);

  return (
    <div className="page">
      <div className="title">{isToday ? "오늘 급식" : "급식"}</div>
      <div className="date-nav">
        <button onClick={() => setDate(shiftDate(date, -1))} aria-label="이전 날">‹</button>
        <span className="muted" style={{ fontSize: 15 }}>{formatDateKo(date)}</span>
        <button onClick={() => setDate(shiftDate(date, 1))} aria-label="다음 날">›</button>
        {!isToday && <button style={{ width: "auto", padding: "0 10px", fontSize: 13, color: "#2563eb" }} onClick={() => setDate(kst(now).date)}>오늘</button>}
      </div>

      <div className="seg" style={{ marginTop: 22 }}>
        {MEAL_TYPES.map((t) => (
          <button key={t} className={type === t ? "on" : ""} onClick={() => setType(t)}>{t}</button>
        ))}
      </div>

      {meal ? (
        <>
          {meal.kcal ? <div className="kcal">🔥 {meal.kcal} kcal</div> : <div style={{ height: 20 }} />}
          {note && <div className="note">{note}</div>}
          <ul className="menu-list">
            {meal.menu.map((m, i) => (
              <li key={i}><span className="num">{i + 1}</span>{m}</li>
            ))}
          </ul>
        </>
      ) : (
        <div className="empty" style={{ marginTop: 30 }}>
          {note || (day ? `${type} 정보가 없어요` : "이 날은 급식 정보가 없어요")}
        </div>
      )}

      <div className="warn"><span>⚠️</span>알레르기 정보는 학교 공식 홈페이지를 통해 확인하시기 바랍니다.</div>
    </div>
  );
}

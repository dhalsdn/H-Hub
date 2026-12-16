"use client";
import { useEffect, useState } from "react";
import { MEAL_TYPES, formatDateKo, kst, mealNote, mealsOn, mealTarget, shiftDate } from "@/lib/school";
import { postJSON, useMonthMeals, useWide } from "./hooks";

const ALLERGY = ["", "난류", "우유", "메밀", "땅콩", "대두", "밀", "고등어", "게", "새우", "돼지고기", "복숭아", "토마토", "아황산류", "호두", "닭고기", "쇠고기", "오징어", "조개류", "잣"];

function useLikes(date) {
  const [data, setData] = useState({ counts: {}, mine: [] });
  useEffect(() => {
    let alive = true;
    fetch(`/api/meal-like?date=${date}`, { cache: "no-store" }).then((r) => r.json())
      .then((d) => alive && d.counts && setData(d)).catch(() => {});
    return () => { alive = false; };
  }, [date]);
  const toggle = async (type, item) => {
    const field = `${type}|${item}`;
    const liked = data.mine.includes(field);
    // 먼저 화면에 반영하고 서버에 저장
    setData((d) => ({
      counts: { ...d.counts, [field]: Math.max(0, (d.counts[field] || 0) + (liked ? -1 : 1)) },
      mine: liked ? d.mine.filter((f) => f !== field) : [...d.mine, field],
    }));
    await postJSON("/api/meal-like", { date, type, item });
  };
  return [data, toggle];
}

export default function Meal({ now }) {
  const [date, setDate] = useState(mealTarget(now).date);
  const [type, setType] = useState(mealTarget(now).type);
  const [openAllergy, setOpenAllergy] = useState(null);
  const month = useMonthMeals(date);
  const day = mealsOn(date, month);
  const meal = day?.[type];
  const isToday = date === kst(now).date;
  const note = mealNote(date, month);
  const [likes, toggle] = useLikes(date);
  const wide = useWide(); // 아이패드 가로: 조식·중식·석식을 나란히

  // 한 끼 메뉴 목록
  const menuList = (t, m) => {
    const best = Math.max(0, ...m.menu.map((x) => likes.counts[`${t}|${x}`] || 0));
    return (
      <ul className="menu-list">
        {m.menu.map((name, i) => {
          const field = `${t}|${name}`;
          const n = likes.counts[field] || 0;
          const mine = likes.mine.includes(field);
          const al = m.allergy?.[i] || [];
          const key = `${t}${i}`;
          return (
            <li key={i}>
              <span className="num">{i + 1}</span>
              <div className="menu-name" onClick={() => al.length && setOpenAllergy(openAllergy === key ? null : key)}>
                {name}
                {n >= 3 && n === best && <span className="hot">인기</span>}
                {al.length > 0 && <span className="al-dot" title="알레르기 정보">ⓘ</span>}
                {openAllergy === key && <div className="al-info">{al.map((a) => ALLERGY[a] || a).join(", ")}</div>}
              </div>
              <button className={`like${mine ? " on" : ""}`} onClick={() => toggle(t, name)} aria-label={`${name} 좋아요`}>
                👍{n > 0 && <span>{n}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    );
  };
  const emptyText = (t) => note || (day ? `${t} 정보가 없어요` : month?.source === "error" ? `급식을 불러오지 못했어요 (${month.error})` : month ? "이 날은 급식 정보가 없어요" : "불러오는 중…");

  return (
    <div className="page">
      <div className="title">{isToday ? "오늘 급식" : "급식"}</div>
      <div className="date-nav">
        <button onClick={() => setDate(shiftDate(date, -1))} aria-label="이전 날">‹</button>
        <span className="muted" style={{ fontSize: 15 }}>{formatDateKo(date)}</span>
        <button onClick={() => setDate(shiftDate(date, 1))} aria-label="다음 날">›</button>
        {!isToday && <button style={{ width: "auto", padding: "0 10px", fontSize: 13, color: "#2563eb" }} onClick={() => setDate(kst(now).date)}>오늘</button>}
      </div>

      {wide ? (
        <>
          {note && day && <div className="note" style={{ marginTop: 20 }}>{note}</div>}
          {day ? (
            <div className="meal-cols">
              {MEAL_TYPES.map((t) => (
                <div key={t} className="meal-col">
                  <div className="meal-col-head">
                    <b>{t}</b>{day[t]?.kcal ? <span className="kcal small">🔥 {day[t].kcal} kcal</span> : null}
                  </div>
                  {day[t] ? menuList(t, day[t]) : <div className="empty">{t} 없음</div>}
                </div>
              ))}
            </div>
          ) : <div className="empty" style={{ marginTop: 30 }}>{emptyText(type)}</div>}
        </>
      ) : (
        <>
          <div className="seg" style={{ marginTop: 22 }}>
            {MEAL_TYPES.map((t) => (
              <button key={t} className={type === t ? "on" : ""} onClick={() => setType(t)}>{t}</button>
            ))}
          </div>
          {meal ? (
            <>
              {meal.kcal ? <div className="kcal">🔥 {meal.kcal} kcal</div> : <div style={{ height: 20 }} />}
              {note && <div className="note">{note}</div>}
              {menuList(type, meal)}
            </>
          ) : (
            <div className="empty" style={{ marginTop: 30 }}>{emptyText(type)}</div>
          )}
        </>
      )}

      <div className="warn"><span>⚠️</span>알레르기 정보는 학교 공식 홈페이지를 통해 확인하시기 바랍니다.{meal?.allergy ? " 메뉴를 누르면 알레르기 성분이 보여요." : ""}</div>
    </div>
  );
}

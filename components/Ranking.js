"use client";
import { useEffect, useState } from "react";
import { hm, kst } from "@/lib/school";
import { postJSON, useVisiblePoll } from "./hooks";
import { Avatar, openProfile } from "./Profile";

export function useRanking(period, refreshKey, mode = "person") {
  const [data, setData] = useState(null);
  useVisiblePoll((alive) => {
    fetch(`/api/ranking?period=${period}${mode === "class" ? "&mode=class" : ""}`, { cache: "no-store" })
      .then((r) => r.json()).then((d) => alive() && setData(d)).catch(() => {});
  }, 120000, [period, refreshKey, mode]); // 2분마다, 화면을 볼 때만
  return data;
}

const podiumStyle = {
  1: { av: "#f59e0b", base: "#fcd34d", h: 110, medal: "🥇" },
  2: { av: "#94a3b8", base: "#e2e8f0", h: 80, medal: "🥈" },
  3: { av: "#d97706", base: "#fde68a", h: 64, medal: "🥉" },
};

// 오늘 응원한 친구 (기기에 저장, 서버도 하루 한 번만 받음)
function useCheered() {
  const day = kst().date;
  const key = `hhub_cheered_${day}`;
  const [set, setSet] = useState([]);
  useEffect(() => {
    try { setSet(JSON.parse(localStorage.getItem(key) || "[]")); } catch {}
    Object.keys(localStorage).filter((k) => k.startsWith("hhub_cheered_") && k !== key).forEach((k) => localStorage.removeItem(k));
  }, [key]);
  const add = (t) => { const n = [...set, t]; setSet(n); localStorage.setItem(key, JSON.stringify(n)); };
  return [set, add];
}

function CheerBtn({ row, cheered, onCheer }) {
  if (!row.token || row.me) return null;
  const done = cheered.includes(row.token);
  return (
    <button className={`cheer${done ? " done" : ""}`} disabled={done} aria-label={`${row.name} 응원하기`}
      onClick={(e) => { e.stopPropagation(); onCheer(row); }}>🔥</button>
  );
}

export default function Ranking({ refreshKey, toast }) {
  const [period, setPeriod] = useState("day");
  const [mode, setMode] = useState("person");
  const data = useRanking(period, refreshKey, mode);
  const [cheered, addCheer] = useCheered();
  const isClass = mode === "class" && data?.mode === "class";
  const rows = !isClass ? data?.rows || [] : [];
  const top = [rows[1], rows[0], rows[2]].filter(Boolean); // 2-1-3 순서로 배치

  const cheer = async (row) => {
    addCheer(row.token);
    const d = await postJSON("/api/cheer", { to: row.token });
    toast?.(d.ok ? (d.already ? "오늘은 이미 응원했어요" : `${row.name}에게 응원을 보냈어요 🔥`) : d.error);
  };

  return (
    <div>
      <div className="row between">
        <div className="section-title">🏆 {data ? `${data.grade}학년` : "우리학년"} 랭킹</div>
        <div className="seg" style={{ width: 150 }}>
          <button className={period === "day" ? "on" : ""} onClick={() => setPeriod("day")}>오늘</button>
          <button className={period === "week" ? "on" : ""} onClick={() => setPeriod("week")}>이번 주</button>
        </div>
      </div>
      <div className="seg mini" style={{ marginTop: 12 }}>
        <button className={mode === "person" ? "on" : ""} onClick={() => setMode("person")}>개인</button>
        <button className={mode === "class" ? "on" : ""} onClick={() => setMode("class")}>반 대항</button>
      </div>

      {isClass && (
        <>
          <div className="muted" style={{ fontSize: 13, marginTop: 12 }}>반 평균 = 반 전체 공부 시간 ÷ 가입한 학생 수</div>
          {data.classes.length === 0 && <div className="empty">아직 기록이 없어요.</div>}
          {data.classes.map((c) => (
            <div key={c.cls} className={`rank-row${c.me ? " me" : ""}`}>
              <div className="rank-no">{c.rank}</div>
              <div style={{ fontSize: 17, fontWeight: 700 }}>{c.cls}반</div>
              {c.me && <span className="tag">우리 반</span>}
              <span className="cls">{c.active}/{c.members}명 참여</span>
              <div style={{ marginLeft: "auto", fontWeight: 700, whiteSpace: "nowrap" }}>평균 {hm(c.avg)}</div>
            </div>
          ))}
        </>
      )}

      {!isClass && data && !data.mode && rows.length === 0 && <div className="empty">아직 기록이 없어요. 첫 번째로 공부를 시작해 보세요!</div>}

      {!isClass && top.length > 0 && (
        <div className="podium">
          {top.map((r) => {
            const st = podiumStyle[r.rank];
            return (
              <div className="pod" key={r.rank}>
                <div style={{ display: "flex", justifyContent: "center", position: "relative" }}>
                  <Avatar emoji={r.emoji} photo={r.photo} color={r.emoji ? r.color : st.av} name={r.name} size={56} radius={16} onClick={() => openProfile(r.token)} />
                </div>
                <div className="nm">{r.badge && <span title="지난주 TOP3">{r.badge}</span>}{r.name}{r.me && <span className="tag" style={{ marginLeft: 4 }}>나</span>}</div>
                <div className="tm">{hm(r.seconds)}<br />{r.cls}반 <CheerBtn row={r} cheered={cheered} onCheer={cheer} /></div>
                <div className="base" style={{ background: st.base, height: st.h }}>{st.medal} {r.rank}</div>
              </div>
            );
          })}
        </div>
      )}

      {!isClass && rows.slice(3).map((r) => (
        <div key={r.rank} className={`rank-row${r.me ? " me" : ""}`}>
          <div className="rank-no">{r.rank}</div>
          <Avatar emoji={r.emoji} photo={r.photo} color={r.color} name={r.name} size={34} radius={11} onClick={() => openProfile(r.token)} />
          <div style={{ fontSize: 17, fontWeight: 600, whiteSpace: "nowrap", cursor: "pointer" }} onClick={() => openProfile(r.token)}>{r.badge && <span title="지난주 TOP3">{r.badge}</span>}{r.name}</div>
          <span className="cls">{r.cls}반</span>
          {r.me && <span className="tag">나</span>}
          <div style={{ marginLeft: "auto", fontWeight: 700, whiteSpace: "nowrap" }}>{hm(r.seconds)}</div>
          <CheerBtn row={r} cheered={cheered} onCheer={cheer} />
        </div>
      ))}
      {!isClass && rows.some((r) => r.badge) && <div className="muted" style={{ fontSize: 12, marginTop: 12 }}>👑🥈🥉 = 지난주 학년 TOP3 · 🔥 = 친구 응원 (하루 한 번)</div>}
    </div>
  );
}

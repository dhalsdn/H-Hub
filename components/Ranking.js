"use client";
import { useEffect, useState } from "react";
import { hm } from "@/lib/school";

export function useRanking(period, refreshKey) {
  const [data, setData] = useState(null);
  useEffect(() => {
    let alive = true;
    const get = () => fetch(`/api/ranking?period=${period}`, { cache: "no-store" })
      .then((r) => r.json()).then((d) => alive && setData(d)).catch(() => {});
    get();
    const t = setInterval(get, 30000); // 30초마다 새로고침
    return () => { alive = false; clearInterval(t); };
  }, [period, refreshKey]);
  return data;
}

const podiumStyle = {
  1: { av: "#f59e0b", base: "#fcd34d", h: 110, medal: "🥇" },
  2: { av: "#94a3b8", base: "#e2e8f0", h: 80, medal: "🥈" },
  3: { av: "#d97706", base: "#fde68a", h: 64, medal: "🥉" },
};

export default function Ranking({ refreshKey }) {
  const [period, setPeriod] = useState("day");
  const data = useRanking(period, refreshKey);
  const rows = data?.rows || [];
  const top = [rows[1], rows[0], rows[2]].filter(Boolean); // 2-1-3 순서로 배치

  return (
    <div>
      <div className="row between">
        <div className="section-title">🏆 {data ? `${data.grade}학년` : "우리학년"} 랭킹</div>
        <div className="seg" style={{ width: 170 }}>
          <button className={period === "day" ? "on" : ""} onClick={() => setPeriod("day")}>오늘</button>
          <button className={period === "week" ? "on" : ""} onClick={() => setPeriod("week")}>이번 주</button>
        </div>
      </div>

      {data && rows.length === 0 && <div className="empty">아직 기록이 없어요. 첫 번째로 공부를 시작해 보세요!</div>}

      {top.length > 0 && (
        <div className="podium">
          {top.map((r) => {
            const st = podiumStyle[r.rank];
            return (
              <div className="pod" key={r.rank}>
                <div className="av" style={{ background: st.av }}>{r.name[0]}</div>
                <div className="nm">{r.name}{r.me && <span className="tag" style={{ marginLeft: 4 }}>나</span>}</div>
                <div className="tm">{hm(r.seconds)}<br />{r.cls}반</div>
                <div className="base" style={{ background: st.base, height: st.h }}>{st.medal} {r.rank}</div>
              </div>
            );
          })}
        </div>
      )}

      {rows.slice(3).map((r) => (
        <div key={r.rank} className={`rank-row${r.me ? " me" : ""}`}>
          <div className="rank-no">{r.rank}</div>
          <div style={{ fontSize: 17, fontWeight: 600 }}>{r.name}</div>
          <span className="cls">{r.cls}반</span>
          {r.me && <span className="tag">나</span>}
          <div style={{ marginLeft: "auto", fontWeight: 700 }}>{hm(r.seconds)}</div>
        </div>
      ))}
    </div>
  );
}

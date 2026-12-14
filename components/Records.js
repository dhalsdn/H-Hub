"use client";
import { useEffect, useState } from "react";
import { hm, kst, shiftDate } from "@/lib/school";

const SUBJ_COLORS = { 국어: "#ef4444", 수학: "#2563eb", 영어: "#16a34a", 사회: "#f59e0b", 과학: "#9333ea", 한국사: "#0891b2", 기타: "#94a3b8" };

// 내 기록: 최근 7일 막대 + 이번 달 달력 + 과목별 시간
export default function Records({ refreshKey }) {
  const [data, setData] = useState(null);
  const [scope, setScope] = useState("week");
  useEffect(() => {
    fetch("/api/history", { cache: "no-store" }).then((r) => r.json()).then(setData).catch(() => {});
  }, [refreshKey]);
  if (!data?.days) return <div className="card" style={{ marginTop: 12 }}><div className="muted">불러오는 중…</div></div>;

  const today = kst().date;
  const week = Array.from({ length: 7 }, (_, i) => shiftDate(today, i - 6));
  const max = Math.max(3600, ...week.map((d) => data.days[d] || 0));
  const sum7 = week.reduce((s, d) => s + (data.days[d] || 0), 0);

  // 이번 달 달력 (월요일 시작)
  const first = today.slice(0, 8) + "01";
  const lead = (new Date(first + "T00:00:00Z").getUTCDay() + 6) % 7;
  const [y, m] = today.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: last }, (_, i) => `${today.slice(0, 8)}${String(i + 1).padStart(2, "0")}`)];
  const level = (s) => (!s ? 0 : s < 3600 ? 1 : s < 3 * 3600 ? 2 : s < 5 * 3600 ? 3 : 4);
  const monthSum = cells.reduce((s, d) => s + (d ? data.days[d] || 0 : 0), 0);

  const subj = Object.entries(data.subjects?.[scope] || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const subjTotal = subj.reduce((s, [, v]) => s + v, 0);

  return (
    <>
      <div className="card" style={{ marginTop: 12 }}>
        <div className="row between"><b>최근 7일</b><span className="muted" style={{ fontSize: 13 }}>합계 {hm(sum7)} · 하루 평균 {hm(Math.round(sum7 / 7))}</span></div>
        <div className="bars">
          {week.map((d) => {
            const v = data.days[d] || 0;
            return (
              <div key={d} className={`bar${d === today ? " today" : ""}`}>
                <div className="bar-val">{v ? (v >= 3600 ? `${(v / 3600).toFixed(1)}h` : `${Math.round(v / 60)}m`) : ""}</div>
                <div className="bar-track"><div style={{ height: `${(v / max) * 100}%` }} /></div>
                <div className="bar-day">{"일월화수목금토"[new Date(d + "T00:00:00Z").getUTCDay()]}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <div className="row between"><b>{m}월 공부 달력</b><span className="muted" style={{ fontSize: 13 }}>이번 달 {hm(monthSum)}</span></div>
        <div className="heat">
          {"월화수목금토일".split("").map((w) => <div key={w} className="heat-h">{w}</div>)}
          {cells.map((d, i) => d ? (
            <div key={i} className={`heat-c l${level(data.days[d])}${d === today ? " today" : ""}`} title={`${d} ${hm(data.days[d] || 0)}`}>{Number(d.slice(8))}</div>
          ) : <div key={i} />)}
        </div>
        <div className="heat-legend">적게 <i className="l1" /><i className="l2" /><i className="l3" /><i className="l4" /> 많이 <span className="muted">(1·3·5시간 기준)</span></div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <div className="row between">
          <b>과목별</b>
          <div className="seg mini" style={{ width: 140 }}>
            <button className={scope === "week" ? "on" : ""} onClick={() => setScope("week")}>이번 주</button>
            <button className={scope === "all" ? "on" : ""} onClick={() => setScope("all")}>전체</button>
          </div>
        </div>
        {subj.length === 0 ? (
          <div className="muted" style={{ fontSize: 14, marginTop: 12 }}>공부를 시작할 때 과목을 고르면 여기에 쌓여요.</div>
        ) : (
          <>
            <div className="subj-bar">
              {subj.map(([k, v]) => <div key={k} style={{ width: `${(v / subjTotal) * 100}%`, background: SUBJ_COLORS[k] || "#94a3b8" }} />)}
            </div>
            {subj.map(([k, v]) => (
              <div key={k} className="subj-row">
                <i style={{ background: SUBJ_COLORS[k] || "#94a3b8" }} />{k}
                <span className="muted" style={{ marginLeft: "auto" }}>{Math.round((v / subjTotal) * 100)}%</span>
                <b>{hm(v)}</b>
              </div>
            ))}
          </>
        )}
      </div>
    </>
  );
}

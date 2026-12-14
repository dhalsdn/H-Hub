"use client";
import { useState } from "react";
import Ranking from "./Ranking";
import { hms } from "@/lib/school";

const PRESETS = [30, 70, 80, 100];

export default function Timer({ running, elapsed, start, stop, rankKey }) {
  const [minutes, setMinutes] = useState(30);
  const adjust = (d) => setMinutes((m) => Math.min(360, Math.max(1, m + d)));

  let display, state, progress;
  if (running?.target) {
    display = hms(running.target - elapsed);
    state = "집중 중";
    progress = elapsed / running.target;
  } else if (running) {
    display = hms(elapsed);
    state = "스톱워치로 공부 중";
    progress = (elapsed % 3600) / 3600;
  } else {
    display = hms(minutes * 60);
    state = "준비";
    progress = 0;
  }

  const R = 130, C = 2 * Math.PI * R;

  return (
    <div className="page">
      <div className="title">타이머</div>
      <div className="subtitle">집중 시간을 설정하세요</div>

      <div className="ring-wrap">
        <svg viewBox="0 0 280 280">
          <circle cx="140" cy="140" r={R} fill="none" stroke="#f1f5f9" strokeWidth="12" />
          <circle cx="140" cy="140" r={R} fill="none" stroke="#2563eb" strokeWidth="12" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - progress)} style={{ transition: "stroke-dashoffset 1s linear" }} />
        </svg>
        <div className="ring-text">
          <div className="ring-time">{display}</div>
          <div className="ring-state" style={running ? { color: "#2563eb", fontWeight: 600 } : {}}>{state}</div>
        </div>
      </div>

      {!running && (
        <>
          <div className="presets">
            {PRESETS.map((p) => (
              <button key={p} className={`preset${minutes === p ? " on" : ""}`} onClick={() => setMinutes(p)}>{p}분</button>
            ))}
          </div>
          <div className="adjust">
            <button onClick={() => adjust(5)}>+5분</button>
            <button onClick={() => adjust(-5)}>-5분</button>
            <button onClick={() => adjust(1)}>+1분</button>
            <button onClick={() => adjust(-1)}>-1분</button>
          </div>
        </>
      )}

      {running ? (
        <button className="primary danger" onClick={() => stop()}>그만하고 기록하기</button>
      ) : (
        <button className="primary" onClick={() => start(minutes * 60)}>시작</button>
      )}

      <div className="divider" />
      <Ranking refreshKey={rankKey} />
    </div>
  );
}

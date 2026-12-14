"use client";
import { useState } from "react";
import { useGoal } from "./Home";
import { electiveGroup, hm } from "@/lib/school";
import useChoices from "./useChoices";
import { AdminPanel, PasswordChange } from "./Account";

const GOALS = [60, 120, 180, 240, 300];

export default function MyPage({ me, onLogout }) {
  const [goal, setGoal] = useGoal();
  const [open, setOpen] = useState(false);
  const u = me.user;
  const [choices, choose] = useChoices();
  const group = electiveGroup(u);
  const blocks = group ? Object.entries(group.blocks).filter(([, opts]) => opts.length > 1) : [];

  return (
    <div className="page">
      <div className="title">마이페이지</div>

      <div className="card" style={{ marginTop: 22 }}>
        <div className="row gap">
          <div className="avatar" style={{ width: 64, height: 64, borderRadius: 18, fontSize: 26 }}>{u.name[0]}</div>
          <div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>{u.name}</div>
            <div className="muted" style={{ marginTop: 4 }}>{u.grade}학년 {u.cls}반 {u.num}번</div>
          </div>
        </div>
        <div className="stats">
          <div className="stat" style={{ background: "#eff6ff", borderColor: "#bfdbfe" }}>
            <span>오늘 랭킹</span><b style={{ color: "#2563eb" }}>{me.rank ? `#${me.rank}` : "-"}</b>
          </div>
          <div className="stat" style={{ background: "#fefce8", borderColor: "#fde68a" }}>
            <span>오늘 공부</span><b style={{ color: "#d97706" }}>{hm(me.today)}</b>
          </div>
          <div className="stat" style={{ background: "#f0fdf4", borderColor: "#bbf7d0" }}>
            <span>이번 주</span><b style={{ color: "#16a34a" }}>{hm(me.week)}</b>
          </div>
          <div className="stat" style={{ background: "#fef2f2", borderColor: "#fecaca" }}>
            <span>연속 기록</span><b style={{ color: "#dc2626" }}>{me.streak}일</b>
          </div>
        </div>
      </div>

      <button className="menu-btn" style={{ marginTop: 20 }} onClick={() => setOpen(!open)}>
        공부 목표 <span className="muted">{hm(goal * 60)} {open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div className="goal-edit">
          {GOALS.map((g) => (
            <button key={g} className={goal === g ? "on" : ""} onClick={() => setGoal(g)}>{g / 60}시간</button>
          ))}
        </div>
      )}
      {blocks.length > 0 && (
        <div style={{ marginTop: 24 }}>
          <div className="section-title" style={{ fontSize: 17 }}>선택과목</div>
          <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>내가 듣는 과목을 고르면 시간표에 반영돼요 (계정에 저장돼서 다른 기기에서도 그대로예요)</div>
          {blocks.map(([b, opts]) => (
            <div className="elec" key={b}>
              <h4>{b} 시간</h4>
              <div className="opts">
                {opts.map((o, i) => (
                  <button key={i} className={choices[b] === i ? "on" : ""} onClick={() => choose(b, i)}>
                    {o.subject}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      <div style={{ marginTop: 24 }} />
      <PasswordChange />
      {u.admin && <AdminPanel />}
      <button className="menu-btn" style={{ color: "#dc2626" }} onClick={onLogout}>
        로그아웃 <span>→</span>
      </button>
    </div>
  );
}

"use client";
import { useState } from "react";
import { useGoal } from "./Home";
import { electiveGroup, hm, personalDdays } from "@/lib/school";
import useChoices from "./useChoices";
import { AdminPanel, PasswordChange } from "./Account";
import Records from "./Records";
import { Avatar, ProfileEditor } from "./Profile";
import { postJSON, useTheme } from "./hooks";

// 나만의 D-day (시험, 수행평가, 대회 등)
function DdayEditor({ me, reload, toast }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [date, setDate] = useState("");
  const list = me.ddays || [];
  const save = async (next) => {
    const d = await postJSON("/api/ddays", { list: next });
    if (d.ok) { await reload(); setLabel(""); setDate(""); } else toast(d.error);
  };
  const shown = personalDdays(list);
  return (
    <>
      <button className="menu-btn" onClick={() => setOpen(!open)}>
        나만의 D-day <span className="muted">{list.length}개 {open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div className="panel">
          {list.map((d, i) => {
            const left = shown.find((x) => x.label === d.label && x.date === d.date);
            return (
              <div key={i} className="row gap">
                <div style={{ flex: 1 }}><b>{d.label}</b> <span className="muted" style={{ fontSize: 13 }}>{d.date}</span></div>
                <span style={{ fontWeight: 800, color: "#ea580c" }}>{left ? left.text : "지남"}</span>
                <button className="x-btn" aria-label="삭제" onClick={() => save(list.filter((_, j) => j !== i))}>✕</button>
              </div>
            );
          })}
          {list.length < 5 && (
            <>
              <input placeholder="이름 (예: 기말고사)" value={label} maxLength={20} onChange={(e) => setLabel(e.target.value)} />
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              <button className="small-primary" disabled={!label.trim() || !date} onClick={() => save([...list, { label: label.trim(), date }])}>추가</button>
            </>
          )}
          <div className="muted" style={{ fontSize: 12 }}>홈 화면에 가까운 순서로 3개까지 보여요.</div>
        </div>
      )}
    </>
  );
}

function ThemePicker() {
  const [theme, setTheme] = useTheme();
  return (
    <div className="menu-btn" style={{ cursor: "default" }}>
      화면 모드
      <div className="seg mini" style={{ width: 180 }}>
        {[["system", "자동"], ["light", "라이트"], ["dark", "다크"]].map(([k, l]) => (
          <button key={k} className={theme === k ? "on" : ""} onClick={() => setTheme(k)}>{l}</button>
        ))}
      </div>
    </div>
  );
}

const GOALS = [60, 120, 180, 240, 300];

export default function MyPage({ me, onLogout, reload, toast }) {
  const [goal, setGoal] = useGoal();
  const [open, setOpen] = useState(false);
  const u = me.user;
  const [choices, choose] = useChoices();
  const group = electiveGroup(u);
  const blocks = group ? Object.entries(group.blocks).filter(([, opts]) => opts.length > 1) : [];

  return (
    <div className="page">
      <div className="title">마이페이지</div>

      <div className="my-cols">
      <div className="col">
      <div className="card" style={{ marginTop: 22 }}>
        <div className="row gap">
          <Avatar emoji={me.profile?.emoji} photo={me.profile?.photo} color={me.profile?.color} name={u.name} size={64} radius={18} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 20, fontWeight: 800 }}>{u.name}</div>
            <div className="muted" style={{ marginTop: 4 }}>{u.grade}학년 {u.cls}반 {u.num}번</div>
            {me.profile?.status && <div style={{ fontSize: 14, marginTop: 6, color: "var(--sub)" }}>“{me.profile.status}”</div>}
            {me.profile?.goal && <div style={{ fontSize: 13, marginTop: 4, color: "#ea580c", fontWeight: 600 }}>🎯 {me.profile.goal}</div>}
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
        <div className="muted" style={{ fontSize: 13, marginTop: 12 }}>🔥 받은 응원 오늘 {me.cheers?.today || 0}개 · 전체 {me.cheers?.total || 0}개</div>
      </div>

      <div className="section-title" style={{ fontSize: 17, marginTop: 26 }}>내 기록</div>
      <Records refreshKey={me.today} />
      </div>

      <div className="col">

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
      <ProfileEditor me={me} reload={reload} toast={toast} />
      <DdayEditor me={me} reload={reload} toast={toast} />
      <ThemePicker />
      <PasswordChange />
      {u.admin && <AdminPanel board={me.board} reload={reload} />}
      <button className="menu-btn" style={{ color: "#dc2626" }} onClick={onLogout}>
        로그아웃 <span>→</span>
      </button>
      </div>
      </div>
    </div>
  );
}

"use client";
import { useEffect, useState } from "react";
import { hm } from "@/lib/school";
import { postJSON } from "./hooks";

export const EMOJIS = ["🐶", "🐱", "🐻", "🐼", "🐨", "🐯", "🦁", "🐰", "🦊", "🐸", "🐧", "🐥", "🦄", "🐳", "🐬", "🦋", "🌸", "🌻", "🍀", "🔥", "⭐", "🌙", "⚡", "🎧", "📚", "✏️", "🏀", "⚽", "🎮", "🎸", "☕", "🍓"];
export const COLORS = ["#2563eb", "#7c3aed", "#db2777", "#dc2626", "#ea580c", "#ca8a04", "#16a34a", "#0891b2", "#475569"];

// 아바타: 이모지가 있으면 이모지, 없으면 이름 첫 글자
export function Avatar({ emoji, color, name, size = 46, radius = "50%", onClick }) {
  return (
    <div className="avatar" onClick={onClick}
      style={{ width: size, height: size, borderRadius: radius, background: color || "#2563eb", fontSize: emoji ? size * 0.52 : size * 0.4, cursor: onClick ? "pointer" : undefined, flex: "none" }}>
      {emoji || String(name || "?")[0]}
    </div>
  );
}

// 어디서나 친구 프로필 열기 (토큰 = 랭킹·톡방에서 받은 값, 나는 "me")
export function openProfile(token) {
  if (!token) return;
  window.dispatchEvent(new CustomEvent("hhub-profile", { detail: token }));
}

export function ProfileSheet() {
  const [token, setToken] = useState(null);
  const [p, setP] = useState(null);
  useEffect(() => {
    const on = (e) => { setToken(e.detail); setP(null); };
    window.addEventListener("hhub-profile", on);
    return () => window.removeEventListener("hhub-profile", on);
  }, []);
  useEffect(() => {
    if (!token) return;
    fetch(`/api/profile?t=${encodeURIComponent(token)}`, { cache: "no-store" }).then((r) => r.json()).then(setP).catch(() => setP({ error: "불러오지 못했어요." }));
  }, [token]);
  if (!token) return null;
  return (
    <div className="modal-bg" onClick={() => setToken(null)}>
      <div className="modal profile-sheet" onClick={(e) => e.stopPropagation()}>
        {!p ? <div className="muted" style={{ padding: 30 }}>불러오는 중…</div> : p.error ? <div className="error">{p.error}</div> : (
          <>
            <div className="profile-top" style={{ background: `linear-gradient(135deg, ${p.color}, ${p.color}aa)` }} />
            <div style={{ marginTop: -44, display: "flex", justifyContent: "center" }}>
              <div style={{ border: "4px solid var(--card, #fff)", borderRadius: 26 }}><Avatar emoji={p.emoji} color={p.color} name={p.name} size={80} radius={22} /></div>
            </div>
            <h3 style={{ marginTop: 10 }}>{p.name} {p.me && <span className="tag">나</span>}</h3>
            <div className="muted" style={{ fontSize: 14 }}>{p.cls}반</div>
            {p.status && <p className="profile-status">“{p.status}”</p>}
            {p.goal && <div className="profile-goal">🎯 {p.goal}</div>}
            <div className="profile-stats">
              <div><b>{hm(p.week)}</b><span>이번 주</span></div>
              <div><b>{p.streak}일</b><span>연속 공부</span></div>
              <div><b>{p.cheers}</b><span>받은 응원</span></div>
            </div>
            <button className="modal-sub" onClick={() => setToken(null)}>닫기</button>
          </>
        )}
      </div>
    </div>
  );
}

// 마이페이지: 내 프로필 꾸미기
export function ProfileEditor({ me, reload, toast }) {
  const init = me.profile || {};
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ emoji: init.emoji || null, color: init.color || COLORS[0], status: init.status || "", goal: init.goal || "" });
  const save = async () => {
    const d = await postJSON("/api/profile", f);
    if (d.ok) { toast?.("프로필을 저장했어요"); await reload?.(); setOpen(false); } else toast?.(d.error || "저장하지 못했어요");
  };
  return (
    <>
      <button className="menu-btn" onClick={() => setOpen(!open)}>
        프로필 꾸미기 <span className="muted">{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div className="panel">
          <div className="row gap">
            <Avatar emoji={f.emoji} color={f.color} name={me.user.name} size={56} radius={16} />
            <div className="muted" style={{ fontSize: 13 }}>랭킹·톡방에서 친구들에게 보이는 프로필이에요.</div>
          </div>
          <b style={{ fontSize: 14 }}>아바타</b>
          <div className="emoji-grid">
            <button className={!f.emoji ? "on" : ""} onClick={() => setF({ ...f, emoji: null })} style={{ fontSize: 14, fontWeight: 700 }}>{me.user.name[0]}</button>
            {EMOJIS.map((e) => <button key={e} className={f.emoji === e ? "on" : ""} onClick={() => setF({ ...f, emoji: e })}>{e}</button>)}
          </div>
          <b style={{ fontSize: 14 }}>배경색</b>
          <div className="color-row">
            {COLORS.map((c) => <button key={c} aria-label={c} className={f.color === c ? "on" : ""} style={{ background: c }} onClick={() => setF({ ...f, color: c })} />)}
          </div>
          <input placeholder="상태 메시지 (예: 오늘도 화이팅!)" maxLength={40} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} />
          <input placeholder="목표 (예: 컴퓨터공학과, 수학 1등급)" maxLength={30} value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value })} />
          <button className="small-primary" onClick={save}>저장</button>
        </div>
      )}
    </>
  );
}

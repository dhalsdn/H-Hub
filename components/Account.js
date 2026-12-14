"use client";
import { useState } from "react";

async function post(url, body) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return res.json();
}

// 비밀번호 변경
export function PasswordChange() {
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState(null);
  const digits = (v) => v.replace(/\D/g, "").slice(0, 4);

  const submit = async () => {
    const d = await post("/api/account/password", { current: cur, next });
    setMsg(d.ok ? { ok: true, text: "비밀번호를 바꿨어요. 다른 기기에서는 다시 로그인해야 해요." } : { ok: false, text: d.error });
    if (d.ok) { setCur(""); setNext(""); }
  };

  return (
    <>
      <button className="menu-btn" onClick={() => setOpen(!open)}>
        비밀번호 변경 <span className="muted">{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div className="panel">
          <input type="password" inputMode="numeric" placeholder="지금 비밀번호 4자리" value={cur} onChange={(e) => setCur(digits(e.target.value))} />
          <input type="password" inputMode="numeric" placeholder="새 비밀번호 4자리" value={next} onChange={(e) => setNext(digits(e.target.value))} />
          <button className="small-primary" disabled={cur.length !== 4 || next.length !== 4} onClick={submit}>변경하기</button>
          {msg && <div className={msg.ok ? "ok" : "error"}>{msg.text}</div>}
        </div>
      )}
    </>
  );
}

// 관리자: 학번 조회 → 비밀번호 초기화 / 계정 삭제
export function AdminPanel() {
  const [open, setOpen] = useState(false);
  const [id, setId] = useState("");
  const [info, setInfo] = useState(null);
  const [msg, setMsg] = useState(null);

  const run = async (action) => {
    if (action === "delete" && !confirm(`${id} (${info?.name}) 계정과 이번 주 기록을 삭제할까요?`)) return;
    if (action === "reset" && !confirm(`${id} (${info?.name}) 비밀번호를 초기화할까요?`)) return;
    const d = await post("/api/admin", { action, id });
    if (action === "info") { setInfo(d.ok ? d : null); setMsg(d.ok ? null : { ok: false, text: d.error }); return; }
    setMsg(d.ok ? { ok: true, text: d.message } : { ok: false, text: d.error });
    setInfo(null);
  };

  return (
    <>
      <button className="menu-btn" onClick={() => setOpen(!open)}>
        🛠 관리자 <span className="muted">{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div className="panel">
          <div className="muted" style={{ fontSize: 13 }}>비밀번호를 잊었거나, 남이 학번을 먼저 가입했을 때 사용해요.</div>
          <div className="row gap">
            <input inputMode="numeric" placeholder="학번 5자리" value={id}
              onChange={(e) => { setId(e.target.value.replace(/\D/g, "").slice(0, 5)); setInfo(null); setMsg(null); }} />
            <button className="small-primary" style={{ width: 90 }} disabled={id.length !== 5} onClick={() => run("info")}>조회</button>
          </div>
          {info && (
            <>
              <div style={{ fontWeight: 700 }}>{id} · {info.name}</div>
              <div className="row gap">
                <button className="small-primary" onClick={() => run("reset")}>비밀번호 초기화</button>
                <button className="small-primary danger" onClick={() => run("delete")}>계정 삭제</button>
              </div>
            </>
          )}
          {msg && <div className={msg.ok ? "ok" : "error"}>{msg.text}</div>}
        </div>
      )}
    </>
  );
}

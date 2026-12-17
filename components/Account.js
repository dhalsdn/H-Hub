"use client";
import { useEffect, useState } from "react";
import { SongAdmin } from "./Song";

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

// 없는 반(7반 이상)으로 가입한 계정 정리
function BadClassAdmin() {
  const [list, setList] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { post("/api/admin", { action: "badClasses" }).then((d) => setList(d.ok ? d.list : [])); }, []);
  const clean = async () => {
    if (!confirm(`7반 이상으로 가입한 계정 ${list.length}개를 모두 삭제할까요?\n(공부 기록·프로필도 함께 지워져요)`)) return;
    setBusy(true);
    const d = await post("/api/admin", { action: "cleanupClasses" });
    setBusy(false);
    setMsg(d.ok ? { ok: true, text: d.message } : { ok: false, text: d.error });
    if (d.ok) setList(d.list);
  };
  return (
    <div className="panel">
      <b>🧹 없는 반 계정 정리</b>
      <div className="muted" style={{ fontSize: 13 }}>학년마다 1~6반까지만 있어요. 7반 이상 학번으로는 이제 가입·로그인할 수 없고, 이미 가입한 계정은 여기서 지울 수 있어요.</div>
      {list === null ? <div className="muted">찾는 중…</div> : list.length === 0 ? (
        <div className="ok">7반 이상으로 가입한 계정이 없어요.</div>
      ) : (
        <>
          <div style={{ fontSize: 14, lineHeight: 1.7 }}>
            {list.map((a) => <div key={a.id}>{a.id} · {a.name || "(이름 없음)"} <span className="muted">({a.id[0]}학년 {Number(a.id.slice(1, 3))}반)</span></div>)}
          </div>
          <button className="small-primary danger" disabled={busy} onClick={clean}>{busy ? "삭제하는 중…" : `${list.length}개 계정 모두 삭제`}</button>
        </>
      )}
      {msg && <div className={msg.ok ? "ok" : "error"}>{msg.text}</div>}
    </div>
  );
}

// 관리자: 공지사항 · 학사일정
function BoardAdmin({ board, reload }) {
  const [text, setText] = useState(board?.notice?.text || "");
  const [date, setDate] = useState("");
  const [title, setTitle] = useState("");
  const [msg, setMsg] = useState(null);
  const run = async (body) => {
    const d = await post("/api/admin", body);
    setMsg(d.ok ? { ok: true, text: d.message } : { ok: false, text: d.error });
    if (d.ok) { setTitle(""); await reload?.(); }
  };
  const custom = (board?.events || []).filter((e) => !e.base);
  return (
    <div className="panel">
      <b>📢 공지</b>
      <textarea rows={2} maxLength={200} placeholder="홈 화면 맨 위에 보일 공지 (비우고 저장하면 내려가요)" value={text} onChange={(e) => setText(e.target.value)} />
      <button className="small-primary" onClick={() => run({ action: "notice", text })}>공지 저장</button>
      <b style={{ marginTop: 8 }}>📅 학사일정 추가</b>
      <div className="row gap">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ maxWidth: 160 }} />
        <input placeholder="일정 (예: 기말고사)" maxLength={30} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <button className="small-primary" disabled={!date || !title.trim()} onClick={() => run({ action: "addEvent", date, title })}>일정 추가</button>
      {custom.map((e, i) => (
        <div key={i} className="row gap" style={{ fontSize: 14 }}>
          <span className="muted">{e.date}</span><span style={{ flex: 1 }}>{e.title}</span>
          <button className="x-btn" aria-label="일정 삭제" onClick={() => run({ action: "removeEvent", date: e.date, title: e.title })}>✕</button>
        </div>
      ))}
      {msg && <div className={msg.ok ? "ok" : "error"}>{msg.text}</div>}
    </div>
  );
}

// 관리자: 학번 조회 → 비밀번호 초기화 / 계정 삭제
export function AdminPanel({ board, reload }) {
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
      {open && <BoardAdmin board={board} reload={reload} />}
      {open && <SongAdmin reload={reload} />}
      {open && (
        <div className="panel">
          <b>👤 계정 관리</b>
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
      {open && <BadClassAdmin />}
    </>
  );
}

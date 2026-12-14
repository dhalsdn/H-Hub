"use client";
import { useState } from "react";

export default function Login({ onDone }) {
  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [needName, setNeedName] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    const res = await fetch("/api/login", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, name, pin }),
    });
    const data = await res.json();
    setBusy(false);
    if (data.ok) return onDone();
    if (data.needName) setNeedName(true);
    setError(data.error || "로그인에 실패했어요.");
  };

  return (
    <form className="login" onSubmit={submit}>
      <h1>H-Hub</h1>
      <p>학번으로 로그인하세요</p>
      <div className="field">
        <label>학번</label>
        <input inputMode="numeric" maxLength={5} placeholder="예: 20105" value={id}
          onChange={(e) => setId(e.target.value.replace(/\D/g, ""))} />
        <div className="hint">학년 1자리 + 반 2자리 + 번호 2자리 (2학년 1반 5번 → 20105)</div>
      </div>
      {needName && (
        <div className="field">
          <label>이름 (처음 한 번만)</label>
          <input placeholder="홍길동" maxLength={10} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
      )}
      <div className="field">
        <label>비밀번호 (숫자 4자리)</label>
        <input type="password" inputMode="numeric" maxLength={4} placeholder="••••" value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
        <div className="hint">처음 로그인할 때 정한 번호가 내 비밀번호가 돼요.</div>
      </div>
      {error && <div className="error">{error}</div>}
      <button className="primary" disabled={busy || id.length !== 5 || pin.length !== 4}>
        {busy ? "확인 중…" : "로그인"}
      </button>
    </form>
  );
}

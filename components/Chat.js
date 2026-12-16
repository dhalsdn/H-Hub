"use client";
import { useEffect, useRef, useState } from "react";
import { postJSON, useVisiblePoll } from "./hooks";
import { Avatar, openProfile } from "./Profile";

const time = (ms) => new Date(ms + 9 * 3600000).toISOString().slice(11, 16);
const day = (ms) => { const d = new Date(ms + 9 * 3600000); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${"일월화수목금토"[d.getUTCDay()]}요일`; };

export default function Chat({ me, toast }) {
  const admin = me.user.admin;
  const [grade, setGrade] = useState(me.user.grade);
  const [msgs, setMsgs] = useState([]);
  const [pin, setPin] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState(false);
  const [menu, setMenu] = useState(null); // 메뉴를 연 메시지 id
  const [rules, setRules] = useState(false);
  const last = useRef(null);
  const nearBottom = useRef(true);
  const sending = useRef(false);
  const press = useRef(null);
  // 길게 누르기(아이패드·폰) 또는 짧게 누르기 모두 메뉴 열기
  const pressStart = (id) => { clearTimeout(press.current); press.current = setTimeout(() => { press.current = "long"; setMenu(id); navigator.vibrate?.(15); }, 450); };
  const pressEnd = () => { if (press.current !== "long") clearTimeout(press.current); };
  const tapBubble = (id) => { if (press.current === "long") { press.current = null; return; } setMenu(menu === id ? null : id); };

  useEffect(() => { setRules(localStorage.getItem("hhub_chat_rules") !== "1"); }, []);
  useEffect(() => { setMsgs([]); setPin(null); setLoaded(false); last.current = null; }, [grade]);

  const fetchNew = async (alive = () => true) => {
    const q = new URLSearchParams({ grade: String(grade) });
    if (last.current) q.set("after", last.current);
    const d = await fetch(`/api/chat?${q}`, { cache: "no-store" }).then((r) => r.json()).catch(() => null);
    if (!d || d.error || !alive()) return;
    setPin(d.pin);
    setMsgs((old) => {
      let next = d.full ? d.msgs : [...old, ...d.msgs];
      if (!d.full && d.ids) { // 지워진 메시지 반영 (최근 100개 범위)
        const keep = new Set(d.ids);
        const cut = next.length - d.ids.length - d.msgs.length;
        next = next.filter((m, i) => i < cut || keep.has(m.id) || d.msgs.some((x) => x.id === m.id));
      }
      if (d.reports) next = next.map((m) => (d.reports[m.id] ? { ...m, reports: d.reports[m.id] } : m));
      if (next.length) last.current = next[next.length - 1].id;
      return next.slice(-300);
    });
    setLoaded(true);
  };
  useVisiblePoll((alive) => { fetchNew(alive); }, 4000, [grade]);

  // 새 메시지가 오면 아래로 (위로 스크롤해서 보고 있을 땐 그대로)
  useEffect(() => {
    const onScroll = () => { nearBottom.current = window.innerHeight + window.scrollY >= document.body.scrollHeight - 160; };
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => { if (nearBottom.current) window.scrollTo(0, document.body.scrollHeight); }, [msgs.length]);

  const send = async () => {
    if (!text.trim() || sending.current) return;
    sending.current = true;
    const d = await postJSON("/api/chat", { action: "send", grade, text, notice });
    sending.current = false;
    if (d.ok) { setText(""); setNotice(false); nearBottom.current = true; fetchNew(); } else toast?.(d.error);
  };
  const act = async (action, m) => {
    setMenu(null);
    if (action === "delete" && !confirm("이 메시지를 지울까요?")) return;
    if (action === "mute" && !confirm(`${m.name}의 채팅을 제한할까요? (모든 학년 톡방)`)) return;
    const d = await postJSON("/api/chat", { action, grade, id: m?.id, token: m?.token });
    toast?.(d.ok ? d.message : d.error);
    if (d.ok) { last.current = null; fetchNew(); }
  };

  let prevDay = null;
  return (
    <div className="page chat-page">
      <div className="row between">
        <div>
          <div className="title">{grade}학년 톡방</div>
          <div className="subtitle">같은 학년 친구들과 이야기해요</div>
        </div>
        {admin && (
          <div className="seg mini" style={{ width: 150 }}>
            {[1, 2, 3].map((g) => <button key={g} className={grade === g ? "on" : ""} onClick={() => setGrade(g)}>{g}학년</button>)}
          </div>
        )}
      </div>

      {rules && (
        <div className="chat-rules">
          <b>톡방 약속 🙌</b>
          <ul>
            <li>이름과 반이 그대로 보여요.</li>
            <li>욕설·비방·놀림·개인정보 공유는 안 돼요.</li>
            <li>불편한 메시지는 눌러서 <b>신고</b>해 주세요. 관리자가 지우거나 채팅을 제한할 수 있어요.</li>
          </ul>
          <button className="small-primary" onClick={() => { localStorage.setItem("hhub_chat_rules", "1"); setRules(false); }}>알겠어요</button>
        </div>
      )}

      {pin && (
        <div className="chat-pin">
          <span>📢</span>
          <div style={{ flex: 1, minWidth: 0 }}><b>공지</b> {pin.text}</div>
          {admin && <button onClick={() => act("pin", null)} aria-label="고정 해제">✕</button>}
        </div>
      )}

      <div className="chat-list">
        {loaded && msgs.length === 0 && <div className="empty">아직 메시지가 없어요. 먼저 인사해 보세요 👋</div>}
        {msgs.map((m, i) => {
          const d = day(m.at);
          const showDay = d !== prevDay; prevDay = d;
          const prev = msgs[i - 1];
          const grouped = prev && !showDay && prev.token === m.token && m.at - prev.at < 3 * 60000 && !m.notice;
          return (
            <div key={m.id}>
              {showDay && <div className="chat-day">{d}</div>}
              <div className={`msg${m.mine ? " mine" : ""}${grouped ? " grouped" : ""}${m.notice ? " msg-notice" : ""}`}>
                {!m.mine && (grouped ? <div style={{ width: 38 }} /> : <Avatar emoji={m.emoji} color={m.color} name={m.name} size={38} radius={13} onClick={() => openProfile(m.token)} />)}
                <div className="msg-body">
                  {!m.mine && !grouped && (
                    <div className="msg-name" onClick={() => openProfile(m.token)}>
                      {m.name} <span>{m.cls}반</span>{m.admin && <span className="admin-tag">관리자</span>}
                    </div>
                  )}
                  <div className="msg-row">
                    <div className="bubble"
                      onClick={() => tapBubble(m.id)}
                      onPointerDown={() => pressStart(m.id)} onPointerUp={pressEnd} onPointerLeave={pressEnd} onPointerCancel={pressEnd}
                      onContextMenu={(e) => { e.preventDefault(); setMenu(m.id); }}>
                      {m.notice && <b className="notice-tag">📢 공지 </b>}{m.text}
                    </div>
                    <div className="msg-side">
                      <button className="msg-more" aria-label="메시지 메뉴" onClick={() => setMenu(menu === m.id ? null : m.id)}>⋯</button>
                      <span className="msg-time">{m.reports ? <span className="rep">⚠️{m.reports}</span> : null}{time(m.at)}</span>
                    </div>
                  </div>
                  {menu === m.id && (
                    <div className="msg-menu">
                      {!m.mine && <button onClick={() => { setMenu(null); openProfile(m.token); }}>프로필</button>}
                      {!m.mine && <button onClick={() => act("report", m)}>신고</button>}
                      {(m.mine || admin) && <button className="danger" onClick={() => act("delete", m)}>🗑 삭제</button>}
                      {admin && <button onClick={() => act("pin", m)}>공지 고정</button>}
                      {admin && !m.mine && <button onClick={() => act("mute", m)}>채팅 제한</button>}
                      {admin && !m.mine && <button onClick={() => act("unmute", m)}>제한 해제</button>}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="chat-input">
        {admin && (
          <label className="notice-check"><input type="checkbox" checked={notice} onChange={(e) => setNotice(e.target.checked)} /> 📢 공지로 보내기 (맨 위에 고정)</label>
        )}
        <div className="row gap">
          <textarea rows={1} maxLength={300} placeholder="메시지 보내기" value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
          <button className="send-btn" disabled={!text.trim()} onClick={send} aria-label="보내기">↑</button>
        </div>
      </div>
    </div>
  );
}

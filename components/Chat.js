"use client";
import { useEffect, useRef, useState } from "react";
import { postJSON, useVisiblePoll } from "./hooks";
import { Avatar, openProfile } from "./Profile";

const time = (ms) => new Date(ms + 9 * 3600000).toISOString().slice(11, 16);
// 사진을 최대 1280px JPG로 줄인다. 다시 그리면서 위치정보(EXIF)도 같이 빠진다.
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
    for (const q of [0.82, 0.7, 0.55]) {
      const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", q));
      if (blob && blob.size <= 1.8 * 1024 * 1024) return { blob, w, h };
    }
    return null;
  } finally { URL.revokeObjectURL(url); }
}
const photoBox = (m) => {
  const W = 220, ratio = m.w && m.h ? m.h / m.w : 0.75;
  return { width: W, height: Math.round(Math.min(320, Math.max(90, W * ratio))) };
};

// 음성 메시지 재생기 (한 번에 하나만 재생)
let playing = null;
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function VoicePlayer({ src, dur, mine }) {
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  const [t, setT] = useState(0);
  const toggle = (e) => {
    e.stopPropagation();
    const a = ref.current;
    if (!a) return;
    if (on) { a.pause(); return; }
    if (playing && playing !== a) playing.pause();
    playing = a;
    a.play().catch(() => setOn(false));
  };
  const total = dur || 1;
  return (
    <div className={`voice${mine ? " mine" : ""}`} onClick={(e) => e.stopPropagation()}>
      <audio ref={ref} src={src} preload="none"
        onPlay={() => setOn(true)} onPause={() => setOn(false)}
        onEnded={() => { setOn(false); setT(0); }} onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} />
      <button className="voice-btn" onClick={toggle} aria-label={on ? "일시정지" : "재생"}>{on ? "❚❚" : "▶"}</button>
      <div className="voice-bar"><div style={{ width: `${Math.min(100, (t / total) * 100)}%` }} /></div>
      <span className="voice-time">{mmss(on || t ? t : total)}</span>
    </div>
  );
}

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
  const [uploading, setUploading] = useState(false);
  const [viewer, setViewer] = useState(null); // 크게 보는 사진 주소
  const fileRef = useRef(null);
  const [rec, setRec] = useState(null); // 녹음 중이면 { sec }
  const recRef = useRef(null);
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
  const sendPhoto = async (file) => {
    if (!file || uploading) return;
    if (!file.type.startsWith("image/")) { toast?.("사진 파일만 보낼 수 있어요."); return; }
    setUploading(true);
    try {
      const s = await shrink(file).catch(() => null);
      if (!s) { toast?.("이 사진은 보낼 수 없어요. 다른 사진을 골라 주세요."); return; }
      const f = new FormData();
      f.append("image", s.blob, "photo.jpg"); f.append("grade", String(grade));
      f.append("w", String(s.w)); f.append("h", String(s.h));
      if (text.trim()) f.append("text", text);
      const d = await fetch("/api/chat/photo", { method: "POST", body: f }).then((r) => r.json()).catch(() => ({ error: "사진을 보내지 못했어요. 인터넷 연결을 확인해 주세요." }));
      if (d.ok) { setText(""); nearBottom.current = true; fetchNew(); } else toast?.(d.error);
    } finally { setUploading(false); if (fileRef.current) fileRef.current.value = ""; }
  };
  // ---- 음성 메시지 녹음 (최대 1분) ----
  const startRec = async () => {
    if (rec || uploading) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { toast?.("이 브라우저에서는 녹음할 수 없어요."); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch { toast?.("마이크를 쓸 수 없어요. 설정에서 마이크 권한을 허용해 주세요."); return; }
    const type = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find((x) => MediaRecorder.isTypeSupported?.(x));
    let mr;
    try { mr = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 }); }
    catch { mr = new MediaRecorder(stream); }
    const r = { mr, stream, chunks: [], at: Date.now(), send: false };
    mr.ondataavailable = (e) => { if (e.data?.size) r.chunks.push(e.data); };
    mr.onstop = () => {
      stream.getTracks().forEach((tr) => tr.stop());
      clearInterval(r.tick);
      recRef.current = null; setRec(null);
      const sec = Math.min(60, Math.round((Date.now() - r.at) / 1000));
      if (!r.send) return;
      if (sec < 1) { toast?.("너무 짧아요. 조금 더 길게 녹음해 주세요."); return; }
      sendVoice(new Blob(r.chunks, { type: mr.mimeType || type || "audio/mp4" }), sec);
    };
    r.tick = setInterval(() => {
      const sec = Math.floor((Date.now() - r.at) / 1000);
      setRec({ sec });
      if (sec >= 60) stopRec(true);
    }, 250);
    recRef.current = r; setRec({ sec: 0 });
    mr.start();
  };
  const stopRec = (send) => {
    const r = recRef.current;
    if (!r || r.mr.state === "inactive") return;
    r.send = send;
    r.mr.stop();
  };
  useEffect(() => () => { const r = recRef.current; if (r) { r.send = false; try { r.mr.stop(); } catch {} } }, []);
  const sendVoice = async (blob, sec) => {
    setUploading(true);
    try {
      const f = new FormData();
      f.append("audio", blob, blob.type.includes("webm") ? "voice.webm" : "voice.m4a");
      f.append("dur", String(sec)); f.append("grade", String(grade));
      const d = await fetch("/api/chat/voice", { method: "POST", body: f }).then((r) => r.json()).catch(() => ({ error: "음성 메시지를 보내지 못했어요. 인터넷 연결을 확인해 주세요." }));
      if (d.ok) { nearBottom.current = true; fetchNew(); } else toast?.(d.error);
    } finally { setUploading(false); }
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
          <div style={{ flex: 1, minWidth: 0 }}><b>공지</b> {pin.text || (pin.img ? "📷 사진" : pin.voice ? "🎤 음성 메시지" : "")}</div>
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
                {!m.mine && (grouped ? <div style={{ width: 38 }} /> : <Avatar emoji={m.emoji} photo={m.photo} color={m.color} name={m.name} size={38} radius={13} onClick={() => openProfile(m.token)} />)}
                <div className="msg-body">
                  {!m.mine && !grouped && (
                    <div className="msg-name" onClick={() => openProfile(m.token)}>
                      {m.name} <span>{m.cls}반</span>{m.admin && <span className="admin-tag">관리자</span>}
                    </div>
                  )}
                  <div className="msg-row">
                    <div className={`bubble${m.img ? " has-photo" : ""}${m.voice ? " has-voice" : ""}`}
                      onClick={() => tapBubble(m.id)}
                      onPointerDown={() => pressStart(m.id)} onPointerUp={pressEnd} onPointerLeave={pressEnd} onPointerCancel={pressEnd}
                      onContextMenu={(e) => { e.preventDefault(); setMenu(m.id); }}>
                      {m.img && (
                        <img className="msg-photo" src={m.img} alt="보낸 사진" loading="lazy" style={photoBox(m)}
                          onClick={(e) => { e.stopPropagation(); if (press.current === "long") { press.current = null; return; } setViewer(m.img); }} draggable={false} />
                      )}
                      {m.voice && <VoicePlayer src={m.voice} dur={m.dur} mine={m.mine} />}
                      {(m.notice || m.text) && <div className={m.img ? "photo-cap" : undefined}>{m.notice && <b className="notice-tag">📢 공지 </b>}{m.text}</div>}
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
        {rec ? (
          <div className="row gap rec-bar">
            <button className="rec-cancel" onClick={() => stopRec(false)} aria-label="녹음 취소">✕</button>
            <div className="rec-info"><span className="rec-dot" /> 녹음 중 <b>{mmss(rec.sec)}</b> <span className="muted">/ 1:00</span></div>
            <button className="send-btn" onClick={() => stopRec(true)} aria-label="음성 메시지 보내기">↑</button>
          </div>
        ) : (
          <div className="row gap">
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => sendPhoto(e.target.files?.[0])} />
            <button className="photo-btn" disabled={uploading} onClick={() => fileRef.current?.click()} aria-label="사진 보내기">{uploading ? <span className="spin" /> : "📷"}</button>
            <textarea rows={1} maxLength={300} placeholder="메시지 보내기" value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
            {text.trim()
              ? <button className="send-btn" onClick={send} aria-label="보내기">↑</button>
              : <button className="photo-btn mic-btn" disabled={uploading} onClick={startRec} aria-label="음성 메시지 녹음">🎤</button>}
          </div>
        )}
      </div>

      {viewer && (
        <div className="photo-viewer" onClick={() => setViewer(null)}>
          <img src={viewer} alt="사진 크게 보기" />
          <button aria-label="닫기">✕</button>
        </div>
      )}
    </div>
  );
}

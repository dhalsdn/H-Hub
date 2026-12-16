"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Login from "@/components/Login";
import Home from "@/components/Home";
import Timer from "@/components/Timer";
import Meal from "@/components/Meal";
import Timetable from "@/components/Timetable";
import MyPage from "@/components/MyPage";
import Nav from "@/components/Nav";
import { initChoices } from "@/components/useChoices";
import MiniPlayer from "@/components/Player";
import Chat from "@/components/Chat";
import { ProfileSheet } from "@/components/Profile";

const MAX_SESSION_SEC = 6 * 60 * 60;
const CHECK_EVERY = 90 * 60 * 1000; // 90분마다 "공부 중인가요?" 확인
const CHECK_GRACE = 10 * 60 * 1000; // 확인 안 하면 10분 뒤 자동 종료 (서버도 같은 기준으로 기록)

export default function App() {
  const [me, setMe] = useState(undefined); // undefined=불러오는 중, null=로그인 안 함
  const [tab, setTab] = useState("home");
  const [now, setNow] = useState(Date.now());
  const [toast, setToast] = useState("");
  const [rankKey, setRankKey] = useState(0); // 바뀌면 랭킹 다시 불러오기
  const offset = useRef(0); // 서버 시계 - 내 기기 시계
  const stopping = useRef(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/me", { cache: "no-store" });
    const data = await res.json();
    if (data.now) offset.current = data.now - Date.now();
    if (data.user) initChoices(data.user, data.choices);
    setMe(data.user ? data : null);
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() + offset.current), 1000);
    return () => clearInterval(t);
  }, []);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(""), 2600); };

  const running = me?.running || null;
  const elapsed = running ? Math.max(0, (now - running.start) / 1000) : 0;
  const limit = running ? running.target || MAX_SESSION_SEC : 0;

  const start = async (target = null, subject = null, mode = null) => {
    const res = await fetch("/api/study/start", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ target, subject, mode }),
    });
    const data = await res.json();
    if (data.now) offset.current = data.now - Date.now();
    setMe((m) => ({ ...m, running: data.running }));
  };

  const ping = async () => {
    const res = await fetch("/api/study/ping", { method: "POST" });
    const data = await res.json();
    if (data.now) offset.current = data.now - Date.now();
    setMe((m) => ({ ...m, running: data.running }));
    showToast("좋아요! 계속 집중해요 💪");
  };

  const stop = useCallback(async (reason = "manual") => {
    if (stopping.current) return;
    stopping.current = true;
    try {
      const res = await fetch("/api/study/stop", { method: "POST" });
      const { added } = await res.json();
      if (reason === "finished") { beep(); showToast(running?.mode === "yaja" ? "야자 한 차시 끝! 수고했어요 🌙" : "타이머 완료! 수고했어요 👏"); }
      else if (reason === "nocheck") showToast("확인이 없어서 자동으로 끝냈어요. 마지막 확인 후 100분까지만 기록돼요");
      else if (added) showToast(added < 60 ? `${added}초 기록했어요` : `${Math.floor(added / 60)}분 기록했어요`);
      else showToast("10초 미만은 기록되지 않아요");
      await load();
      setRankKey((k) => k + 1);
    } finally { stopping.current = false; }
  }, [load, running]);

  // 집중 확인: 마지막 확인 후 90분이 지나면 묻고, 100분까지 답이 없으면 종료
  const lastPing = running ? running.lastPing || running.start : 0;
  const needCheck = running && now - lastPing >= CHECK_EVERY;
  const checkDeadline = lastPing + CHECK_EVERY + CHECK_GRACE;
  const checkLeft = Math.max(0, Math.ceil((checkDeadline - now) / 60000));

  // 타이머가 끝났거나, 최대 시간을 넘겼거나, 확인이 없으면 자동 종료
  useEffect(() => {
    if (!running) return;
    const endAt = running.start + limit * 1000;
    if (now >= endAt && endAt <= checkDeadline) stop(running.target ? "finished" : "max");
    else if (now >= checkDeadline) stop("nocheck");
  }, [running, now, limit, checkDeadline, stop]);

  if (me === undefined) return <div className="app" />;
  if (me === null) return <div className="app"><Login onDone={load} /></div>;

  const props = { me, now, running, elapsed, start, stop, rankKey, go: setTab, toast: showToast, reload: load };
  return (
    <div className="app">
      {tab === "home" && <Home {...props} />}
      {tab === "timer" && <Timer {...props} />}
      {tab === "meal" && <Meal now={now} />}
      {tab === "table" && <Timetable me={me} now={now} go={setTab} />}
      {tab === "chat" && <Chat me={me} toast={showToast} />}
      {tab === "my" && <MyPage me={me} reload={load} toast={showToast} onLogout={async () => { await fetch("/api/logout", { method: "POST" }); setMe(null); setTab("home"); }} />}
      <MiniPlayer />
      <ProfileSheet />
      <Nav tab={tab} setTab={setTab} />
      {toast && <div className="toast">{toast}</div>}
      {needCheck && (
        <div className="modal-bg">
          <div className="modal">
            <div style={{ fontSize: 40 }}>📚</div>
            <h3>아직 공부 중인가요?</h3>
            <p>90분마다 한 번씩 확인해요.<br />{checkLeft}분 안에 답하지 않으면 자동으로 끝나요.</p>
            <button className="primary" onClick={ping}>네, 공부 중이에요</button>
            <button className="modal-sub" onClick={() => stop()}>그만하고 기록하기</button>
          </div>
        </div>
      )}
    </div>
  );
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.2, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.3);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.3);
    });
    navigator.vibrate?.([200, 100, 200]);
  } catch {}
}

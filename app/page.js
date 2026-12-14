"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Login from "@/components/Login";
import Home from "@/components/Home";
import Timer from "@/components/Timer";
import Meal from "@/components/Meal";
import Timetable from "@/components/Timetable";
import MyPage from "@/components/MyPage";
import Nav from "@/components/Nav";

const MAX_SESSION_SEC = 6 * 60 * 60;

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

  const start = async (target = null) => {
    const res = await fetch("/api/study/start", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ target }),
    });
    const data = await res.json();
    if (data.now) offset.current = data.now - Date.now();
    setMe((m) => ({ ...m, running: data.running }));
  };

  const stop = useCallback(async (finished = false) => {
    if (stopping.current) return;
    stopping.current = true;
    try {
      const res = await fetch("/api/study/stop", { method: "POST" });
      const { added } = await res.json();
      if (finished) { beep(); showToast("타이머 완료! 수고했어요 👏"); }
      else if (added) showToast(added < 60 ? `${added}초 기록했어요` : `${Math.floor(added / 60)}분 기록했어요`);
      else showToast("10초 미만은 기록되지 않아요");
      await load();
      setRankKey((k) => k + 1);
    } finally { stopping.current = false; }
  }, [load]);

  // 타이머가 끝났거나 최대 시간을 넘기면 자동 종료
  useEffect(() => {
    if (running && elapsed >= limit) stop(!!running.target);
  }, [running, elapsed, limit, stop]);

  if (me === undefined) return <div className="app" />;
  if (me === null) return <div className="app"><Login onDone={load} /></div>;

  const props = { me, now, running, elapsed, start, stop, rankKey, go: setTab };
  return (
    <div className="app">
      {tab === "home" && <Home {...props} />}
      {tab === "timer" && <Timer {...props} />}
      {tab === "meal" && <Meal now={now} />}
      {tab === "table" && <Timetable me={me} now={now} go={setTab} />}
      {tab === "my" && <MyPage me={me} onLogout={async () => { await fetch("/api/logout", { method: "POST" }); setMe(null); setTab("home"); }} />}
      <Nav tab={tab} setTab={setTab} />
      {toast && <div className="toast">{toast}</div>}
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

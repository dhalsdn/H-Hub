"use client";
import { useState } from "react";
import { postJSON } from "./hooks";
import { playSong } from "./Player";

// 홈: 오늘의 노래 카드 + 신청곡 보내기
export function SongCard({ song, toast }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: "", artist: "", url: "" });
  const [msg, setMsg] = useState(null);
  const send = async () => {
    const d = await postJSON("/api/songs", f);
    if (d.ok) { setOpen(false); setF({ title: "", artist: "", url: "" }); setMsg(null); toast?.(d.message); }
    else setMsg(d.error || "신청하지 못했어요.");
  };
  return (
    <div className="card song-card" style={{ marginTop: 14 }}>
      <div className="row between">
        <div className="card-label"><span className="icon-chip" style={{ background: "#fce7f3" }}>🎵</span>오늘의 노래</div>
        <button className="link-btn" onClick={() => setOpen(!open)}>{open ? "닫기" : "노래 신청"}</button>
      </div>
      {song ? (
        <>
          <div className="song" role="button" tabIndex={0}
            onClick={() => song.yt ? playSong(song) : window.open(song.link, "_blank", "noopener")}>
            {song.yt
              ? <img className="song-thumb" src={`https://i.ytimg.com/vi/${song.yt}/mqdefault.jpg`} alt="" loading="lazy" />
              : <div className="song-thumb song-thumb-empty">🎧</div>}
            <div className="song-info">
              <div className="song-title">{song.title}</div>
              <div className="song-artist">{song.artist}</div>
              {song.by && <div className="song-by">{song.by.grade}학년 {song.by.cls}반 친구의 신청곡</div>}
            </div>
            <span className="song-play">▶</span>
          </div>
          <div className="song-hint">{song.yt ? "누르면 H-Hub 안에서 바로 재생돼요 · 다른 탭으로 가도 계속 나와요" : "이 곡은 링크가 없어서 유튜브 검색으로 연결돼요"}</div>
        </>
      ) : <div className="muted" style={{ marginTop: 12 }}>아직 노래가 없어요</div>}
      {open && (
        <div className="panel" style={{ marginTop: 12 }}>
          <div className="muted" style={{ fontSize: 13 }}>공부할 때 듣기 좋은 노래를 추천해 주세요. 하루 한 곡, 관리자가 확인한 뒤 올라가요.</div>
          <input placeholder="노래 제목" maxLength={40} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          <input placeholder="가수" maxLength={30} value={f.artist} onChange={(e) => setF({ ...f, artist: e.target.value })} />
          <input placeholder="유튜브 링크 (선택)" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} />
          <button className="small-primary" disabled={!f.title.trim() || !f.artist.trim()} onClick={send}>신청하기</button>
          {msg && <div className="error">{msg}</div>}
        </div>
      )}
    </div>
  );
}

// 관리자: 신청곡 승인, 노래 추가·삭제, 오늘의 곡 고정
export function SongAdmin({ reload }) {
  const [data, setData] = useState(null);
  const [f, setF] = useState({ title: "", artist: "", url: "" });
  const [msg, setMsg] = useState(null);
  const [plUrl, setPlUrl] = useState("");
  const [busy, setBusy] = useState(null);
  const run = async (body) => {
    setBusy(body.action); setMsg(null);
    const d = await postJSON("/api/admin", body).finally(() => setBusy(null));
    if (d.ok && body.action === "songImport") setPlUrl("");
    if (d.ok) { setData(d); if (d.message) setMsg({ ok: true, text: d.message }); if (body.action === "songAdd") setF({ title: "", artist: "", url: "" }); if (body.action !== "songList") reload?.(); }
    else setMsg({ ok: false, text: d.error });
  };
  if (!data) return (
    <div className="panel">
      <b>🎵 오늘의 노래</b>
      <button className="small-primary" onClick={() => run({ action: "songList" })}>노래 목록 · 신청곡 관리 열기</button>
    </div>
  );
  return (
    <div className="panel">
      <b>🎵 오늘의 노래</b>
      {data.ytReady ? (
        <div className="yt-auto">
          <div style={{ fontSize: 14, fontWeight: 700 }}>🤖 자동으로 채우기</div>
          <div className="muted" style={{ fontSize: 12 }}>유튜브 재생목록 링크 하나만 넣으면 그 안의 곡이 전부 들어가요. 링크 없는 곡은 유튜브에서 자동으로 찾아요.</div>
          <div className="row gap">
            <input placeholder="유튜브 재생목록 링크 (list=… 가 있는 주소)" value={plUrl} onChange={(e) => setPlUrl(e.target.value)} />
            <button className="small-primary" style={{ flex: "none", width: 96 }} disabled={!plUrl.trim() || !!busy} onClick={() => run({ action: "songImport", url: plUrl })}>{busy === "songImport" ? "가져오는 중…" : "가져오기"}</button>
          </div>
          {data.songs.some((s) => !s.yt) && (
            <button className="small-primary" disabled={!!busy} onClick={() => run({ action: "songAuto" })}>
              {busy === "songAuto" ? "찾는 중…" : `🔎 링크 없는 ${data.songs.filter((s) => !s.yt).length}곡 자동으로 찾기`}
            </button>
          )}
        </div>
      ) : (
        <div className="muted" style={{ fontSize: 12 }}>💡 Vercel에 <b>YOUTUBE_API_KEY</b>를 넣으면 재생목록 한 번에 가져오기, 유튜브 링크 자동 찾기를 쓸 수 있어요.</div>
      )}
      <div style={{ fontSize: 14, fontWeight: 700 }}>신청곡 {data.requests.length}개</div>
      {data.requests.map((r) => (
        <div key={r.id} className="song-row">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="ellipsis"><b>{r.title}</b> · {r.artist}</div>
            <div className="muted" style={{ fontSize: 12 }}>{r.by.grade}학년 {r.by.cls}반 {r.yt ? "· 링크 있음" : ""}</div>
          </div>
          {r.yt && <a className="x-btn" href={`https://www.youtube.com/watch?v=${r.yt}`} target="_blank" rel="noopener noreferrer">▶</a>}
          <button className="mini-btn" onClick={() => run({ action: "songApprove", songId: r.id })}>승인</button>
          <button className="mini-btn gray" onClick={() => run({ action: "songReject", songId: r.id })}>거절</button>
        </div>
      ))}
      <div style={{ fontSize: 14, fontWeight: 700, marginTop: 6 }}>직접 추가</div>
      <div className="row gap">
        <input placeholder="제목" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <input placeholder="가수" value={f.artist} onChange={(e) => setF({ ...f, artist: e.target.value })} />
      </div>
      <input placeholder={data.ytReady ? "유튜브 링크 (선택, 비우면 자동으로 찾아요)" : "유튜브 링크 (선택, 없으면 검색 결과로 연결)"} value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} />
      <button className="small-primary" disabled={!f.title.trim() || !f.artist.trim() || !!busy} onClick={() => run({ action: "songAdd", ...f })}>{busy === "songAdd" ? "추가하는 중…" : "추가"}</button>
      <div style={{ fontSize: 14, fontWeight: 700, marginTop: 6 }}>목록 {data.songs.length}곡 <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>(날짜마다 순서대로 돌아가요)</span></div>
      <div className="song-list">
        {data.songs.map((s) => (
          <div key={s.id} className="song-row">
            <div className="ellipsis" style={{ flex: 1 }}>{data.pinned === s.id && "📌 "}<b>{s.title}</b> · {s.artist} {s.yt ? "🔗" : <span className="muted" style={{ fontSize: 12 }}>(링크 없음)</span>}</div>
            <button className="mini-btn gray" onClick={() => { const url = prompt(`"${s.title}" 유튜브 링크`, s.yt ? `https://youtu.be/${s.yt}` : ""); if (url !== null) run({ action: "songLink", songId: s.id, url }); }}>링크</button>
            <button className="mini-btn" onClick={() => run({ action: "songPin", songId: data.pinned === s.id ? null : s.id })}>{data.pinned === s.id ? "고정 해제" : "오늘 곡"}</button>
            <button className="x-btn" aria-label="노래 삭제" onClick={() => confirm(`"${s.title}"을(를) 목록에서 지울까요?`) && run({ action: "songRemove", songId: s.id })}>✕</button>
          </div>
        ))}
      </div>
      {msg && <div className={msg.ok ? "ok" : "error"}>{msg.text}</div>}
    </div>
  );
}

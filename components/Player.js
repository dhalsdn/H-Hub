"use client";
import { useEffect, useState } from "react";

// 앱 안 음악 플레이어. 탭을 옮겨도 계속 재생되도록 화면 맨 바깥(page.js)에 한 번만 둔다.
let current = null;
export function playSong(song) {
  current = song;
  window.dispatchEvent(new Event("hhub-play"));
}

export default function MiniPlayer() {
  const [song, setSong] = useState(null);
  const [big, setBig] = useState(true);
  useEffect(() => {
    const on = () => { setSong(current); setBig(true); };
    window.addEventListener("hhub-play", on);
    return () => window.removeEventListener("hhub-play", on);
  }, []);
  if (!song?.yt) return null;
  const close = () => { current = null; setSong(null); };
  return (
    <div className={`player${big ? " big" : ""}`}>
      <div className="player-bar">
        <span className="player-note">🎵</span>
        <div className="player-info">
          <b>{song.title}</b>
          <span>{song.artist}</span>
        </div>
        <button onClick={() => setBig(!big)} aria-label={big ? "작게" : "크게"}>{big ? "▾" : "▴"}</button>
        <button onClick={close} aria-label="닫기">✕</button>
      </div>
      <div className="player-video">
        <iframe
          key={song.yt}
          src={`https://www.youtube-nocookie.com/embed/${song.yt}?autoplay=1&playsinline=1&rel=0`}
          title={`${song.artist} - ${song.title}`}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      </div>
      <a className="player-yt" href={`https://www.youtube.com/watch?v=${song.yt}`} target="_blank" rel="noopener noreferrer">
        재생이 안 되면 유튜브에서 열기 ↗
      </a>
    </div>
  );
}

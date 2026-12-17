// 공지사항과 학사일정. 관리자가 앱에서 바꿀 수 있고, data/events.json의 기본 일정과 합쳐서 보여준다.
import { store } from "./store";
import baseEvents from "@/data/events.json";
import { getPins, getSongs, pickSong, songLink, ensureLink } from "./songs";
import { dateKey } from "./time";

const cache = globalThis.__hhubBoard || (globalThis.__hhubBoard = { at: 0, data: null });

const parse = (raw, fallback) => {
  if (raw && typeof raw === "object") return raw;
  try { return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
};

export async function getBoard() {
  if (cache.data && Date.now() - cache.at < 30000) return cache.data;
  const [notice, events, songs, pins] = await Promise.all([store.get("board:notice"), store.get("board:events"), getSongs(), getPins()]);
  const n = parse(notice, null);
  const song = await ensureLink(pickSong(dateKey(), songs, pins));
  const data = {
    notice: n?.text ? { text: String(n.text), at: Number(n.at) } : null,
    events: [...baseEvents.map((e) => ({ ...e, base: true })), ...parse(events, [])]
      .sort((a, b) => a.date.localeCompare(b.date)),
    song: song ? { title: song.title, artist: song.artist, yt: song.yt || null, by: song.by || null, link: songLink(song) } : null,
  };
  cache.data = data; cache.at = Date.now();
  return data;
}

export function clearBoardCache() { cache.data = null; }

export async function setNotice(text) {
  const t = String(text || "").trim().slice(0, 200);
  await store.set("board:notice", t ? { text: t, at: Date.now() } : "");
  cache.data = null;
}

export async function addEvent(date, title) {
  const events = parse(await store.get("board:events"), []);
  events.push({ date, title: String(title).trim().slice(0, 30) });
  events.sort((a, b) => a.date.localeCompare(b.date));
  await store.set("board:events", events.slice(-60));
  cache.data = null;
}

export async function removeEvent(date, title) {
  const events = parse(await store.get("board:events"), []);
  const i = events.findIndex((e) => e.date === date && e.title === title);
  if (i >= 0) events.splice(i, 1);
  await store.set("board:events", events);
  cache.data = null;
}

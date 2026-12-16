// 오늘의 노래. 관리자가 관리하는 목록에서 날짜마다 한 곡씩 돌아가며 보여준다.
// 목록이 비어 있으면 data/songs.json의 기본 곡을 쓴다. 학생은 하루 한 곡 신청할 수 있다.
import crypto from "crypto";
import { store } from "./store";
import seed from "@/data/songs.json";

const parse = (raw, fallback) => {
  if (raw && typeof raw === "object") return raw;
  try { return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
};
const newId = () => crypto.randomBytes(4).toString("hex");
const clean = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);

// 유튜브 주소만 받는다. 영상 ID를 뽑아서 썸네일·바로가기에 쓴다.
export function youtubeId(url) {
  try {
    const u = new URL(String(url).trim());
    const host = u.hostname.replace(/^(www\.|m\.)/, "");
    let id = null;
    if (host === "youtu.be") id = u.pathname.slice(1);
    else if (host === "youtube.com" || host === "music.youtube.com") {
      id = u.searchParams.get("v") || u.pathname.match(/^\/(?:shorts|embed|live)\/([^/?]+)/)?.[1] || null;
    } else return undefined; // 유튜브가 아님
    return /^[\w-]{11}$/.test(id || "") ? id : null;
  } catch { return undefined; }
}

export function songLink(song) {
  if (song.yt) return `https://www.youtube.com/watch?v=${song.yt}`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${song.artist} ${song.title}`)}`;
}

// 입력 확인: { title, artist, url } → 정리된 곡 또는 { error }
export function makeSong({ title, artist, url }) {
  const t = clean(title, 40), a = clean(artist, 30);
  if (!t || !a) return { error: "노래 제목과 가수를 입력해 주세요." };
  let yt = null;
  if (String(url || "").trim()) {
    yt = youtubeId(url);
    if (yt === undefined) return { error: "유튜브 링크만 넣을 수 있어요." };
    if (!yt) return { error: "유튜브 영상 링크를 확인해 주세요." };
  }
  return { id: newId(), title: t, artist: a, yt };
}

export async function getSongs() {
  const list = parse(await store.get("songs:list"), null);
  return Array.isArray(list) ? list : seed.map((s, i) => ({ id: `seed${i}`, yt: null, ...s }));
}
async function saveSongs(list) { await store.set("songs:list", list.slice(-300)); }

export async function getPins() { return parse(await store.get("songs:pins"), {}); }

// 날짜 → 곡: 고정한 곡이 있으면 그것, 없으면 목록에서 날짜 순서대로
export function pickSong(date, list, pins) {
  if (!list.length) return null;
  const pinned = pins?.[date] && list.find((s) => s.id === pins[date]);
  if (pinned) return pinned;
  const day = Math.floor(Date.parse(date + "T00:00:00Z") / 86400000);
  return list[day % list.length];
}

export async function addSong(input, by = null) {
  const s = makeSong(input);
  if (s.error) return s;
  const list = await getSongs();
  list.push(by ? { ...s, by } : s);
  await saveSongs(list);
  return s;
}

export async function removeSong(id) {
  await saveSongs((await getSongs()).filter((s) => s.id !== id));
}

export async function pinSong(date, id) {
  const pins = await getPins();
  // 지난 날짜 고정은 정리
  for (const d of Object.keys(pins)) if (d < date) delete pins[d];
  if (id) pins[date] = id; else delete pins[date];
  await store.set("songs:pins", pins);
}

// ---- 신청곡 ----
export async function getRequests() { return parse(await store.get("songs:req"), []); }

export async function requestSong(user, input, today) {
  const s = makeSong(input);
  if (s.error) return s;
  const key = `songreq:${user.id}:${today}`;
  if (await store.get(key)) return { error: "신청곡은 하루에 한 곡만 보낼 수 있어요." };
  const reqs = await getRequests();
  if (reqs.length >= 100) return { error: "신청곡이 너무 많이 쌓였어요. 나중에 다시 신청해 주세요." };
  reqs.push({ ...s, by: { grade: user.grade, cls: user.cls }, at: Date.now() });
  await store.set("songs:req", reqs);
  await store.set(key, 1); await store.expire(key, 172800);
  return { ok: true };
}

export async function approveRequest(id) {
  const reqs = await getRequests();
  const r = reqs.find((x) => x.id === id);
  if (!r) return { error: "이미 처리된 신청곡이에요." };
  const list = await getSongs();
  list.push({ id: r.id, title: r.title, artist: r.artist, yt: r.yt, by: r.by });
  await saveSongs(list);
  await store.set("songs:req", reqs.filter((x) => x.id !== id));
  return { ok: true };
}

export async function rejectRequest(id) {
  await store.set("songs:req", (await getRequests()).filter((x) => x.id !== id));
  return { ok: true };
}

// 목록에 있는 곡의 유튜브 링크 넣기·바꾸기 (빈 값이면 링크 삭제)
export async function setSongLink(id, url) {
  let yt = null;
  if (String(url || "").trim()) {
    yt = youtubeId(url);
    if (yt === undefined) return { error: "유튜브 링크만 넣을 수 있어요." };
    if (!yt) return { error: "유튜브 영상 링크를 확인해 주세요." };
  }
  const list = await getSongs();
  const s = list.find((x) => x.id === id);
  if (!s) return { error: "목록에 없는 곡이에요." };
  s.yt = yt;
  await saveSongs(list);
  return { ok: true };
}

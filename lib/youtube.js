// 유튜브 자동 연결: YouTube Data API v3 (무료, 하루 10,000 포인트)
// - 노래 검색(곡마다 100포인트 → 하루 약 100곡): 링크 없는 곡의 영상을 자동으로 찾는다
// - 재생목록 가져오기(50곡에 1포인트): 유튜브 재생목록 링크 하나로 여러 곡을 한 번에 추가
// Vercel 환경 변수 YOUTUBE_API_KEY가 있을 때만 동작한다.
import { store } from "./store";

const BASE = process.env.YOUTUBE_API_BASE || "https://www.googleapis.com/youtube/v3";
export const ytEnabled = () => !!process.env.YOUTUBE_API_KEY;

const decode = (s) => String(s || "")
  .replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

async function call(path, params) {
  const q = new URLSearchParams({ ...params, key: process.env.YOUTUBE_API_KEY });
  const r = await fetch(`${BASE}/${path}?${q}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const reason = String(d?.error?.errors?.[0]?.reason || "");
    if (/quota/i.test(reason)) throw new Error("오늘 유튜브 검색 한도를 다 썼어요. 내일 다시 해 주세요.");
    if (r.status === 404 || /notFound/i.test(reason)) throw new Error("재생목록을 찾지 못했어요. 공개(또는 일부 공개) 재생목록인지 확인해 주세요.");
    if (r.status === 400 || r.status === 403) throw new Error("유튜브 API 키를 확인해 주세요. (YouTube Data API v3 사용 설정이 필요해요)");
    throw new Error("유튜브에 연결하지 못했어요. 잠시 후 다시 해 주세요.");
  }
  return d;
}

// "가수 제목"으로 검색해서 첫 번째(앱 안에서 재생 가능한) 영상을 고른다. 결과는 30일 저장해서 같은 검색을 반복하지 않는다.
export async function searchVideo(artist, title) {
  if (!ytEnabled()) return null;
  const q = `${artist} ${title}`.trim().toLowerCase();
  const key = `ytq:${q.slice(0, 120)}`;
  const hit = await store.get(key);
  if (hit) return hit === "-" ? null : String(hit);
  const d = await call("search", {
    part: "snippet", type: "video", videoEmbeddable: "true", maxResults: "1",
    q: `${artist} ${title}`, regionCode: "KR", relevanceLanguage: "ko", safeSearch: "strict",
  });
  const id = d.items?.[0]?.id?.videoId;
  const yt = /^[\w-]{11}$/.test(id || "") ? id : null;
  await store.set(key, yt || "-"); await store.expire(key, 30 * 86400);
  return yt;
}

// 재생목록 주소에서 ID 뽑기 (youtube.com/playlist?list=..., watch?v=..&list=..., music.youtube.com 모두)
export function playlistId(url) {
  try {
    const u = new URL(String(url).trim());
    if (!/(^|\.)youtube\.com$/.test(u.hostname) && u.hostname !== "youtu.be") return null;
    const id = u.searchParams.get("list");
    return /^[\w-]{10,64}$/.test(id || "") ? id : null;
  } catch { return null; }
}

// 영상 제목·채널 이름으로 노래 제목과 가수를 추측한다
export function guessSong(videoTitle, channel) {
  let t = decode(videoTitle)
    .replace(/[\[(【][^\])】]*(m\/?v|official|audio|lyric|가사|뮤직비디오|video|live|4k|hd|visualizer)[^\])】]*[\])】]/gi, "")
    .replace(/\s+(m\/?v|official (music )?video|official audio|lyrics?)\s*$/i, "")
    .replace(/\s+/g, " ").trim();
  let artist = decode(channel).replace(/\s*-\s*Topic$/i, "").replace(/\s*(official|공식)\s*(youtube)?\s*(channel)?$/i, "").replace(/VEVO$/i, "").trim();
  t = t.replace(/\s+(official\s+)?(m\/?v|music video|audio|lyric video|performance video)\b.*$/i, "").trim();
  const quoted = t.match(/^(.{1,40}?)\s*['‘"“]([^'’"”]{1,60})['’"”]/); // 가수 '제목' 형식
  const m = t.match(/^(.{1,40}?)\s+[-–—|_]\s+(.+)$/);
  if (quoted) { artist = quoted[1].trim() || artist; t = quoted[2].trim(); }
  else if (m) { artist = m[1].trim(); t = m[2].trim(); }
  t = t.replace(/^['"‘“]|['"’”]$/g, "").trim();
  return { title: t.slice(0, 40) || "제목 없음", artist: (artist || "알 수 없음").slice(0, 30) };
}

// 재생목록의 곡들 (최대 200곡)
export async function playlistSongs(listId) {
  if (!ytEnabled()) throw new Error("유튜브 API 키가 아직 없어요.");
  if (/^RD/.test(listId)) throw new Error("유튜브 '믹스'는 가져올 수 없어요. 직접 만든 재생목록 링크를 넣어 주세요.");
  const out = [];
  let pageToken = "";
  for (let page = 0; page < 4; page++) {
    const d = await call("playlistItems", { part: "snippet", playlistId: listId, maxResults: "50", ...(pageToken ? { pageToken } : {}) });
    for (const it of d.items || []) {
      const s = it.snippet || {};
      const yt = s.resourceId?.videoId;
      if (!/^[\w-]{11}$/.test(yt || "") || /^(deleted|private) video$/i.test(s.title || "")) continue;
      out.push({ yt, ...guessSong(s.title, s.videoOwnerChannelTitle || "") });
    }
    pageToken = d.nextPageToken;
    if (!pageToken) break;
  }
  return out;
}

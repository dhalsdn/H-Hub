// 학년 톡방. 메시지는 Redis 리스트 chat:{학년}에 최근 300개까지 보관한다.
// Redis 사용량을 줄이려고 서버 메모리에 15초 동안 보관하고, 그 사이엔 버전 번호만 확인한다.
import crypto from "crypto";
import { store } from "./store";
import { deletePhotos } from "./chatimg";

const KEEP = 300;
const FRESH_MS = 15 * 1000;
const cache = globalThis.__hhubChat || (globalThis.__hhubChat = new Map());
const lastPost = globalThis.__hhubChatPost || (globalThis.__hhubChatPost = new Map());

const parse = (v, fb) => {
  if (v && typeof v === "object") return v;
  try { return v ? JSON.parse(v) : fb; } catch { return fb; }
};

async function reload(grade, version) {
  const [raw, del, pin, rep] = await Promise.all([
    store.lrange(`chat:${grade}`, -KEEP, -1), store.smembers(`chatdel:${grade}`),
    store.get(`chatpin:${grade}`), store.hgetall(`chatrep:${grade}`),
  ]);
  const deleted = new Set((del || []).map(String));
  const msgs = (raw || []).map((m) => parse(m, null)).filter((m) => m && !deleted.has(m.id));
  const reports = {};
  for (const [k, v] of Object.entries(rep || {})) reports[k] = Number(v);
  const data = { at: Date.now(), version, msgs, pin: pin ? String(pin) : null, reports };
  cache.set(grade, data);
  return data;
}

export async function room(grade) {
  const hit = cache.get(grade);
  if (hit && Date.now() - hit.at < FRESH_MS) return hit;
  const version = Number((await store.get(`chatv:${grade}`)) || 0);
  if (hit && hit.version === version) { hit.at = Date.now(); return hit; }
  return reload(grade, version);
}

async function bump(grade) {
  const v = await store.incr(`chatv:${grade}`);
  return reload(grade, v);
}

export async function isMuted(id) { return !!(await store.sismember("chatmute", id)); }

// 보내기 전에 확인 (사진 올리기 전에도 사용)
export async function canPost(user) {
  const last = lastPost.get(user.id) || 0;
  if (Date.now() - last < 2000) return { error: "너무 빨라요. 잠시 후에 보내 주세요." };
  if (await isMuted(user.id)) return { error: "관리자가 채팅을 제한했어요." };
  return { ok: true };
}

const PHOTO_PER_DAY = 10;
// 하루 사진·음성 개수 제한 (저장 공간·업로드 횟수 아끼기). 쓰면 true
export async function takePhotoQuota(id, kind = "chatimg") {
  const d = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  const key = `${kind}:${id}:${d}`;
  const n = await store.incr(key);
  if (n === 1) await store.expire(key, 2 * 86400);
  return n <= PHOTO_PER_DAY;
}

export async function post(user, text, { notice = false, img = null, w = 0, h = 0, voice = null, dur = 0 } = {}) {
  const t = String(text || "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, 300);
  if (!t && !img && !voice) return { error: "메시지를 입력해 주세요." };
  const ok = await canPost(user);
  if (ok.error) return ok;
  lastPost.set(user.id, Date.now());
  const msg = {
    id: Date.now().toString(36) + crypto.randomBytes(3).toString("hex"), at: Date.now(), u: user.id, nm: user.name, t,
    ...(img ? { img, w: Math.round(w) || 0, h: Math.round(h) || 0 } : {}),
    ...(voice ? { v: voice, d: Math.min(60, Math.max(1, Math.round(dur) || 1)) } : {}),
    ...(user.admin ? { a: 1 } : {}), ...(notice && user.admin ? { n: 1 } : {}),
  };
  const key = `chat:${user.grade}`;
  const len = await store.rpush(key, JSON.stringify(msg));
  if (len > KEEP) { // 밀려나는 오래된 메시지의 사진도 지운다
    const old = await store.lrange(key, 0, len - KEEP - 1);
    await store.ltrim(key, -KEEP, -1);
    deletePhotos((old || []).flatMap((m) => { const x = parse(m, null); return [x?.img, x?.v]; })).catch(() => {});
  }
  if (msg.n) await store.set(`chatpin:${user.grade}`, msg.id);
  await bump(user.grade);
  return { ok: true, msg };
}

export async function remove(grade, msgId) {
  await store.sadd(`chatdel:${grade}`, msgId);
  const r = cache.get(grade);
  const m = r?.msgs.find((x) => x.id === msgId);
  if (m?.img || m?.v) await deletePhotos([m.img, m.v]);
  if (r?.pin === msgId) await store.del(`chatpin:${grade}`);
  await bump(grade);
}

export async function setPin(grade, msgId) {
  if (msgId) await store.set(`chatpin:${grade}`, msgId); else await store.del(`chatpin:${grade}`);
  await bump(grade);
}

export async function report(grade, msgId, reporterId) {
  const key = `chatrepby:${grade}:${msgId}`;
  if (await store.sismember(key, reporterId)) return { already: true };
  await store.sadd(key, reporterId); await store.expire(key, 30 * 86400);
  await store.hincrby(`chatrep:${grade}`, msgId, 1);
  await bump(grade);
  return { ok: true };
}

export async function mute(id, on) {
  if (on) await store.sadd("chatmute", id); else await store.srem("chatmute", id);
}
export async function mutedList() { return (await store.smembers("chatmute")).map(String); }

import crypto from "crypto";
import { cookies } from "next/headers";
import { store } from "./store";

const COOKIE = "hhub_token";

// Redis 호출을 줄이려고 로그인 토큰과 학생 정보를 서버 메모리에 잠깐 보관한다.
// (비밀번호 변경·초기화는 같은 서버에선 즉시, 다른 서버 인스턴스에선 최대 5분 안에 반영)
const tokenCache = globalThis.__hhubTokens || (globalThis.__hhubTokens = new Map());
const userCache = globalThis.__hhubUsers || (globalThis.__hhubUsers = new Map());
const TOKEN_TTL = 30 * 60 * 1000;
const USER_TTL = 5 * 60 * 1000;

// 학생 정보(user:{id} 해시). fresh=true면 항상 Redis에서 새로 읽는다.
export async function getUserHash(id, fresh = false) {
  const hit = userCache.get(String(id));
  if (!fresh && hit && Date.now() - hit.at < USER_TTL) return hit.user;
  const user = await store.hgetall(`user:${id}`);
  userCache.set(String(id), { user, at: Date.now() });
  return user;
}
export function forgetUser(id) { userCache.delete(String(id)); }

// 관리자 학번 (비밀번호 초기화·계정 삭제 가능). Vercel 환경변수 ADMIN_IDS="20513,20101"로도 지정할 수 있다.
const ADMIN_IDS = (process.env.ADMIN_IDS || "20513").split(",").map((s) => s.trim()).filter(Boolean);
export const isAdmin = (id) => ADMIN_IDS.includes(String(id));

// 학번 5자리: 학년(1) + 반(2) + 번호(2). 예) 20105 = 2학년 1반 5번
// 해운대고는 학년마다 1~6반까지 있다
export const MAX_CLASS = 6;

// 학번 형식만 확인 (예전에 잘못 가입한 7반 이상 계정을 지울 때 사용)
export function parseAnyId(id) {
  if (!/^[1-3](0[1-9]|1[0-9]|20)(0[1-9]|[1-3][0-9]|4[0-5])$/.test(String(id))) return null;
  return { grade: Number(id[0]), cls: Number(id.slice(1, 3)), num: Number(id.slice(3, 5)) };
}

// 실제로 있는 학번인지 (1~3학년, 1~6반)
export function parseStudentId(id) {
  const info = parseAnyId(id);
  return info && info.cls <= MAX_CLASS ? info : null;
}

export function hashPin(pin, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(pin, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function checkPin(pin, saved) {
  const [salt, hash] = String(saved).split(":");
  const test = crypto.scryptSync(pin, salt, 32).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(test, "hex"));
}

export async function createSession(studentId) {
  const token = crypto.randomBytes(24).toString("hex");
  const saved = { id: String(studentId), t: Date.now() };
  await store.set(`token:${token}`, saved);
  tokenCache.set(token, { saved, at: Date.now() });
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: 60 * 60 * 24 * 180,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) { tokenCache.delete(token); await store.del(`token:${token}`); }
  jar.delete(COOKIE);
}

// 로그인한 학생 정보 (없으면 null)
export async function currentUser() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  let saved;
  const hit = tokenCache.get(token);
  if (hit && Date.now() - hit.at < TOKEN_TTL) saved = hit.saved;
  else {
    saved = await store.get(`token:${token}`);
    if (!saved) return null;
    tokenCache.set(token, { saved, at: Date.now() });
  }
  // 예전 형식(학번 문자열)과 새 형식({ id, t }) 모두 처리
  const id = String(typeof saved === "object" ? saved.id : saved);
  const issued = typeof saved === "object" ? Number(saved.t) : 0;
  const user = await getUserHash(id);
  if (!user || !user.name) return null;
  // 비밀번호 변경·초기화 이전에 만든 로그인은 무효
  if (issued < Number(user.since || 0)) return null;
  if (!parseStudentId(id)) return null; // 없는 반(7반 이상) 계정은 로그인 불가
  return { id, name: String(user.name), admin: isAdmin(id), ...parseStudentId(id) };
}

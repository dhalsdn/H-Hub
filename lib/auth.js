import crypto from "crypto";
import { cookies } from "next/headers";
import { store } from "./store";

const COOKIE = "hhub_token";

// 관리자 학번 (비밀번호 초기화·계정 삭제 가능). Vercel 환경변수 ADMIN_IDS="20513,20101"로도 지정할 수 있다.
const ADMIN_IDS = (process.env.ADMIN_IDS || "20513").split(",").map((s) => s.trim()).filter(Boolean);
export const isAdmin = (id) => ADMIN_IDS.includes(String(id));

// 학번 5자리: 학년(1) + 반(2) + 번호(2). 예) 20105 = 2학년 1반 5번
export function parseStudentId(id) {
  if (!/^[1-3](0[1-9]|1[0-9]|20)(0[1-9]|[1-3][0-9]|4[0-5])$/.test(id)) return null;
  return { grade: Number(id[0]), cls: Number(id.slice(1, 3)), num: Number(id.slice(3, 5)) };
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
  await store.set(`token:${token}`, { id: String(studentId), t: Date.now() });
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: 60 * 60 * 24 * 180,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await store.del(`token:${token}`);
  jar.delete(COOKIE);
}

// 로그인한 학생 정보 (없으면 null)
export async function currentUser() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const saved = await store.get(`token:${token}`);
  if (!saved) return null;
  // 예전 형식(학번 문자열)과 새 형식({ id, t }) 모두 처리
  const id = String(typeof saved === "object" ? saved.id : saved);
  const issued = typeof saved === "object" ? Number(saved.t) : 0;
  const user = await store.hgetall(`user:${id}`);
  if (!user || !user.name) return null;
  // 비밀번호 변경·초기화 이전에 만든 로그인은 무효
  if (issued < Number(user.since || 0)) return null;
  return { id, name: String(user.name), admin: isAdmin(id), ...parseStudentId(id) };
}

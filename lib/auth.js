import crypto from "crypto";
import { cookies } from "next/headers";
import { store } from "./store";

const COOKIE = "hhub_token";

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
  await store.set(`token:${token}`, studentId);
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
  const id = await store.get(`token:${token}`);
  if (!id) return null;
  const user = await store.hgetall(`user:${id}`);
  if (!user) return null;
  return { id: String(id), name: user.name, ...parseStudentId(String(id)) };
}

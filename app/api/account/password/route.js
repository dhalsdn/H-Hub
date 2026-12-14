import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { currentUser, checkPin, hashPin, createSession, forgetUser } from "@/lib/auth";

// 비밀번호 변경: 다른 기기의 로그인은 모두 풀린다
export async function POST(req) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const { current = "", next = "" } = await req.json().catch(() => ({}));
  if (!/^\d{4}$/.test(String(next))) return NextResponse.json({ error: "새 비밀번호는 숫자 4자리예요." }, { status: 400 });
  const saved = await store.hgetall(`user:${user.id}`);
  if (!checkPin(String(current), String(saved.pin))) {
    return NextResponse.json({ error: "지금 비밀번호가 맞지 않아요." }, { status: 401 });
  }
  await store.hset(`user:${user.id}`, { pin: hashPin(String(next)), since: Date.now() }); forgetUser(user.id);
  await new Promise((r) => setTimeout(r, 5)); // 새 로그인이 since보다 늦게 만들어지도록
  await createSession(user.id);
  return NextResponse.json({ ok: true });
}

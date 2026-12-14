import { NextResponse } from "next/server";
import { currentUser, forgetUser } from "@/lib/auth";
import { store } from "@/lib/store";

// 나만의 D-day (최대 5개, 계정에 저장)
export async function POST(req) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const { list } = await req.json().catch(() => ({}));
  if (!Array.isArray(list) || list.length > 5) return NextResponse.json({ error: "D-day는 5개까지 저장할 수 있어요." }, { status: 400 });
  const clean = [];
  for (const d of list) {
    const label = String(d?.label || "").trim().slice(0, 20);
    const date = String(d?.date || "");
    if (!label || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: "이름과 날짜를 확인해 주세요." }, { status: 400 });
    clean.push({ label, date });
  }
  await store.hset(`user:${user.id}`, { ddays: JSON.stringify(clean) }); forgetUser(user.id);
  return NextResponse.json({ ok: true, ddays: clean });
}

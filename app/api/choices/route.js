import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { currentUser, forgetUser } from "@/lib/auth";

// 선택과목 저장 (계정에 저장되어 어느 기기에서나 같게 보인다)
export async function POST(req) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const { choices = {} } = await req.json().catch(() => ({}));
  const clean = {};
  for (const [k, v] of Object.entries(choices)) {
    if (/^[A-E]$/.test(k) && Number.isInteger(v) && v >= 0 && v < 10) clean[k] = v;
  }
  await store.hset(`user:${user.id}`, { elec: JSON.stringify(clean) }); forgetUser(user.id);
  return NextResponse.json({ ok: true, choices: clean });
}

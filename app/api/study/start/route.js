import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { startStudy } from "@/lib/study";

export async function POST(req) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const { target = null, subject = null, mode = null } = await req.json().catch(() => ({}));
  const running = await startStudy(user.id, target, subject, mode);
  return NextResponse.json({ running, now: Date.now() });
}

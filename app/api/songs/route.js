import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { dateKey } from "@/lib/time";
import { requestSong } from "@/lib/songs";

// 학생 신청곡 (관리자가 승인하면 오늘의 노래 목록에 들어간다)
export async function POST(req) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const r = await requestSong(user, body, dateKey());
  if (r.error) return NextResponse.json({ error: r.error }, { status: 400 });
  return NextResponse.json({ ok: true, message: "신청했어요! 관리자가 확인하면 오늘의 노래에 나와요 🎵" });
}

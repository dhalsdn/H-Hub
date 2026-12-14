import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { history, subjects } from "@/lib/study";

export const dynamic = "force-dynamic";

// 내 공부 기록: 날짜별 시간 + 과목별 시간
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const [days, subj] = await Promise.all([history(user.id, user.grade), subjects(user.id)]);
  return NextResponse.json({ days, subjects: subj });
}

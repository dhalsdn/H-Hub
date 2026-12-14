import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { ranking, classRanking } from "@/lib/study";

export const dynamic = "force-dynamic";

// 같은 학년 랭킹. 다른 학생의 학번은 내보내지 않고 이름·반·시간만 보낸다.
// ?period=day|week  ?mode=class (반 대항)
export async function GET(req) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const q = new URL(req.url).searchParams;
  const period = q.get("period") === "week" ? "week" : "day";
  if (q.get("mode") === "class") {
    return NextResponse.json({ grade: user.grade, period, mode: "class", classes: await classRanking(user.grade, period, user.cls) });
  }
  return NextResponse.json({ grade: user.grade, period, rows: await ranking(user.grade, period, user.id, 50) });
}

import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { ranking } from "@/lib/study";

export const dynamic = "force-dynamic";

// 같은 학년 랭킹. 다른 학생의 학번은 내보내지 않고 이름·반·시간만 보낸다.
export async function GET(req) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const period = new URL(req.url).searchParams.get("period") === "week" ? "week" : "day";
  const list = await ranking(user.grade, period, 50);
  return NextResponse.json({
    grade: user.grade,
    period,
    rows: list.map((r, i) => ({
      rank: i + 1, name: r.name, cls: Number(r.id.slice(1, 3)), seconds: r.seconds, me: r.id === user.id,
    })),
  });
}

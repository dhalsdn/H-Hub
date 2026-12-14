import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { getRunning, todaySeconds, weekSeconds, streak, ranking } from "@/lib/study";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ user: null });
  const [running, today, week, days, list] = await Promise.all([
    getRunning(user.id), todaySeconds(user.id, user.grade), weekSeconds(user.id, user.grade),
    streak(user.id), ranking(user.grade, "day", 500),
  ]);
  const idx = list.findIndex((r) => r.id === user.id);
  return NextResponse.json({
    user, running, today, week, streak: days,
    rank: idx >= 0 ? idx + 1 : null, now: Date.now(),
  });
}

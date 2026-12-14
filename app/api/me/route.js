import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { store } from "@/lib/store";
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
  const raw = (await store.hgetall(`user:${user.id}`))?.elec;
  let choices = {};
  try { choices = typeof raw === "string" ? JSON.parse(raw) : raw || {}; } catch {}
  return NextResponse.json({
    user, running, today, week, streak: days, choices,
    rank: idx >= 0 ? idx + 1 : null, now: Date.now(),
  });
}

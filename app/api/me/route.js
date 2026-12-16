import { NextResponse } from "next/server";
import { currentUser, getUserHash } from "@/lib/auth";
import { store } from "@/lib/store";
import { dateKey } from "@/lib/time";
import { getRunning, todaySeconds, weekSeconds, streak, myRank, rememberName } from "@/lib/study";
import { getBoard } from "@/lib/board";
import { getProfiles } from "@/lib/profile";

export const dynamic = "force-dynamic";

const parse = (raw, fallback) => {
  if (raw && typeof raw === "object") return raw;
  try { return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
};

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ user: null });
  const [running, today, week, days, rank, info, cheersToday, board, profiles] = await Promise.all([
    getRunning(user.id), todaySeconds(user.id, user.grade), weekSeconds(user.id, user.grade),
    streak(user.id), myRank(user.id, user.grade), getUserHash(user.id, true),
    store.get(`cheersday:${user.id}:${dateKey()}`), getBoard(), getProfiles(user.grade),
    rememberName(user.id, user.grade, user.name),
  ]);
  return NextResponse.json({
    user, running, today, week, streak: days, rank,
    choices: parse(info?.elec, {}),
    ddays: parse(info?.ddays, []),
    cheers: { today: Number(cheersToday || 0), total: Number(info?.cheers || 0) },
    profile: profiles[user.id] || null,
    board, now: Date.now(),
  });
}

import { NextResponse } from "next/server";
import { currentUser, parseStudentId } from "@/lib/auth";
import { store } from "@/lib/store";
import { openId } from "@/lib/token";
import { getProfiles, saveProfile } from "@/lib/profile";
import { streak, weekSeconds, rosterName } from "@/lib/study";

export const dynamic = "force-dynamic";

// 친구 프로필 보기: ?t=토큰 (같은 학년만, 관리자는 모든 학년)
export async function GET(req) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const t = new URL(req.url).searchParams.get("t");
  const id = t === "me" ? me.id : openId(t);
  const info = id && parseStudentId(id);
  if (!info || (info.grade !== me.grade && !me.admin)) return NextResponse.json({ error: "볼 수 없는 프로필이에요." }, { status: 404 });
  const [profiles, name, week, days, cheers] = await Promise.all([
    getProfiles(info.grade), rosterName(info.grade, id), weekSeconds(id, info.grade), streak(id), store.hget(`user:${id}`, "cheers"),
  ]);
  if (!name) return NextResponse.json({ error: "없는 학생이에요." }, { status: 404 });
  return NextResponse.json({
    name, cls: info.cls, me: id === me.id, ...(profiles[id] || { emoji: null, color: "#2563eb", status: "", goal: "", photo: null }),
    canRemovePhoto: me.admin && id !== me.id && !!profiles[id]?.photo,
    week, streak: days, cheers: Number(cheers || 0),
  });
}

// 내 프로필 저장
export async function POST(req) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const profile = await saveProfile(me, body);
  return NextResponse.json({ ok: true, profile });
}

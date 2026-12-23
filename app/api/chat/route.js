import { NextResponse } from "next/server";
import { currentUser, parseStudentId } from "@/lib/auth";
import { sealId, openId } from "@/lib/token";
import { getRoster } from "@/lib/study";
import { getProfiles, avatarOf } from "@/lib/profile";
import { room, post, remove, setPin, report, mute } from "@/lib/chat";
import { safeImg } from "@/lib/chatimg";

export const dynamic = "force-dynamic";

// 학생은 자기 학년 방만, 관리자는 ?grade=로 다른 학년 방도 볼 수 있다
function gradeFor(me, g) {
  const n = Number(g);
  return me.admin && [1, 2, 3].includes(n) ? n : me.grade;
}

// GET /api/chat?grade=&after=메시지id
export async function GET(req) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const q = new URL(req.url).searchParams;
  const grade = gradeFor(me, q.get("grade"));
  const after = q.get("after");
  const [r, roster, profiles] = await Promise.all([room(grade), getRoster(grade), getProfiles(grade)]);
  const view = (m) => ({
    id: m.id, at: m.at, text: m.t, ...(safeImg(m.img) ? { img: m.img, w: m.w || 0, h: m.h || 0 } : {}), ...(safeImg(m.v) ? { voice: m.v, dur: m.d || 0 } : {}), admin: !!m.a, notice: !!m.n, mine: m.u === me.id,
    name: String(m.nm || roster[m.u] || "알 수 없음"), cls: Number(String(m.u).slice(1, 3)),
    token: m.u === me.id ? "me" : sealId(m.u), ...avatarOf(profiles, m.u),
    ...(me.admin && r.reports[m.id] ? { reports: r.reports[m.id] } : {}),
  });
  let list = r.msgs;
  let full = true;
  if (after) {
    const i = list.findIndex((m) => m.id === after);
    if (i >= 0) { list = list.slice(i + 1); full = false; }
  }
  const pinMsg = r.pin && r.msgs.find((m) => m.id === r.pin);
  return NextResponse.json({
    grade, full, version: r.version,
    msgs: list.map(view),
    ids: full ? undefined : r.msgs.slice(-100).map((m) => m.id), // 삭제된 메시지를 화면에서 지우는 데 사용
    pin: pinMsg ? view(pinMsg) : null,
    reports: me.admin ? r.reports : undefined, // 관리자: 신고 수 (예전 메시지 포함)
  });
}

// POST { action: "send" | "delete" | "pin" | "report" | "mute" | "unmute", ... }
export async function POST(req) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const grade = gradeFor(me, body.grade);
  const { action } = body;

  if (action === "send") {
    const r = await post({ ...me, grade }, body.text, { notice: !!body.notice });
    return r.error ? NextResponse.json({ error: r.error }, { status: 400 }) : NextResponse.json({ ok: true });
  }
  const r = await room(grade);
  const msg = r.msgs.find((m) => m.id === body.id);
  if (action === "report") {
    if (!msg || msg.u === me.id) return NextResponse.json({ error: "신고할 수 없는 메시지예요." }, { status: 400 });
    const x = await report(grade, msg.id, me.id);
    return NextResponse.json({ ok: true, message: x.already ? "이미 신고했어요." : "신고했어요. 관리자가 확인할게요." });
  }
  if (action === "delete") {
    if (!msg || (msg.u !== me.id && !me.admin)) return NextResponse.json({ error: "지울 수 없는 메시지예요." }, { status: 403 });
    await remove(grade, msg.id);
    return NextResponse.json({ ok: true, message: "메시지를 지웠어요." });
  }
  if (!me.admin) return NextResponse.json({ error: "관리자만 쓸 수 있어요." }, { status: 403 });
  if (action === "pin") {
    await setPin(grade, msg ? msg.id : null);
    return NextResponse.json({ ok: true, message: msg ? "공지로 고정했어요." : "고정을 풀었어요." });
  }
  if (action === "mute" || action === "unmute") {
    const id = msg ? msg.u : openId(body.token);
    if (!id || !parseStudentId(id) || id === me.id) return NextResponse.json({ error: "대상을 찾지 못했어요." }, { status: 400 });
    await mute(id, action === "mute");
    return NextResponse.json({ ok: true, message: action === "mute" ? "이 학생의 채팅을 제한했어요." : "채팅 제한을 풀었어요." });
  }
  return NextResponse.json({ error: "알 수 없는 요청이에요." }, { status: 400 });
}

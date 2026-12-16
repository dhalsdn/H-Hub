import { NextResponse } from "next/server";
import { currentUser, parseStudentId } from "@/lib/auth";
import { store } from "@/lib/store";
import { openId } from "@/lib/token";
import { savePhoto, photoReady, checkPhoto } from "@/lib/chatimg";
import { setPhoto } from "@/lib/profile";

export const dynamic = "force-dynamic";

const fail = (error, status = 400) => NextResponse.json({ error }, { status });
const PER_DAY = 5;

// 프로필 사진 올리기: FormData { image } — 브라우저에서 정사각형 320px JPG로 잘라서 보낸다
export async function POST(req) {
  const me = await currentUser();
  if (!me) return fail("로그인이 필요해요.", 401);
  if (!photoReady()) return fail("사진 저장소가 아직 연결되지 않았어요. 관리자에게 알려 주세요.", 503);
  const form = await req.formData().catch(() => null);
  const file = form?.get("image");
  if (!file || typeof file === "string") return fail("사진을 골라 주세요.");
  if (file.size > 2 * 1024 * 1024) return fail("사진이 너무 커요. (최대 2MB)");
  const buf = Buffer.from(await file.arrayBuffer());
  const bad = checkPhoto(buf);
  if (bad.error) return fail(bad.error);

  const d = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  const key = `profimg:${me.id}:${d}`;
  const n = await store.incr(key);
  if (n === 1) await store.expire(key, 2 * 86400);
  if (n > PER_DAY) return fail(`프로필 사진은 하루에 ${PER_DAY}번까지 바꿀 수 있어요.`, 429);

  const saved = await savePhoto(`profile/${me.grade}`, buf);
  if (saved.error) return fail(saved.error);
  const profile = await setPhoto(me.id, me.grade, saved.url);
  return NextResponse.json({ ok: true, profile });
}

// 프로필 사진 지우기: ?t=me (내 사진) 또는 관리자가 ?t=토큰 (부적절한 사진)
export async function DELETE(req) {
  const me = await currentUser();
  if (!me) return fail("로그인이 필요해요.", 401);
  const t = new URL(req.url).searchParams.get("t") || "me";
  const id = t === "me" ? me.id : openId(t);
  const info = id && parseStudentId(id);
  if (!info) return fail("대상을 찾지 못했어요.");
  if (id !== me.id && !me.admin) return fail("관리자만 쓸 수 있어요.", 403);
  await setPhoto(id, info.grade, null);
  return NextResponse.json({ ok: true, message: id === me.id ? "프로필 사진을 지웠어요." : "이 학생의 프로필 사진을 지웠어요." });
}

import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { canPost, takePhotoQuota, post } from "@/lib/chat";
import { savePhoto, photoReady, checkPhoto } from "@/lib/chatimg";

export const dynamic = "force-dynamic";

const fail = (error, status = 400) => NextResponse.json({ error }, { status });

// POST FormData { image, text?, grade?, w, h }  — 사진은 브라우저에서 줄이고(최대 1280px) 위치정보를 뺀 JPG로 보낸다
export async function POST(req) {
  const me = await currentUser();
  if (!me) return fail("로그인이 필요해요.", 401);
  if (!photoReady()) return fail("사진 저장소가 아직 연결되지 않았어요. 관리자에게 알려 주세요.", 503);
  const form = await req.formData().catch(() => null);
  const file = form?.get("image");
  if (!file || typeof file === "string") return fail("사진을 골라 주세요.");
  const n = Number(form.get("grade"));
  const grade = me.admin && [1, 2, 3].includes(n) ? n : me.grade;
  const user = { ...me, grade };

  const ok = await canPost(user);
  if (ok.error) return fail(ok.error);
  if (file.size > 2 * 1024 * 1024) return fail("사진이 너무 커요. (최대 2MB)");
  const buf = Buffer.from(await file.arrayBuffer());
  const bad = checkPhoto(buf);
  if (bad.error) return fail(bad.error);
  if (!(await takePhotoQuota(me.id))) return fail("사진은 하루에 10장까지 보낼 수 있어요.", 429);

  const saved = await savePhoto(`chat/${grade}`, buf);
  if (saved.error) return fail(saved.error);
  const clamp = (v) => Math.min(4000, Math.max(0, Number(v) || 0));
  const r = await post(user, form.get("text") || "", { img: saved.url, w: clamp(form.get("w")), h: clamp(form.get("h")) });
  return r.error ? fail(r.error) : NextResponse.json({ ok: true });
}

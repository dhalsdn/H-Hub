import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { canPost, takePhotoQuota, post } from "@/lib/chat";
import { saveVoice, photoReady, checkVoice } from "@/lib/chatimg";

export const dynamic = "force-dynamic";

const fail = (error, status = 400) => NextResponse.json({ error }, { status });

// POST FormData { audio, dur(초), grade? } — 브라우저에서 최대 1분 녹음한 파일
export async function POST(req) {
  const me = await currentUser();
  if (!me) return fail("로그인이 필요해요.", 401);
  if (!photoReady()) return fail("파일 저장소가 아직 연결되지 않았어요. 관리자에게 알려 주세요.", 503);
  const form = await req.formData().catch(() => null);
  const file = form?.get("audio");
  if (!file || typeof file === "string") return fail("녹음된 소리가 없어요.");
  const n = Number(form.get("grade"));
  const grade = me.admin && [1, 2, 3].includes(n) ? n : me.grade;
  const user = { ...me, grade };

  const ok = await canPost(user);
  if (ok.error) return fail(ok.error);
  if (file.size > 1024 * 1024) return fail("음성 메시지가 너무 길어요. (최대 1분)");
  const buf = Buffer.from(await file.arrayBuffer());
  const bad = checkVoice(buf);
  if (bad.error) return fail(bad.error);
  if (!(await takePhotoQuota(me.id, "chatvoice"))) return fail("음성 메시지는 하루에 10개까지 보낼 수 있어요.", 429);

  const saved = await saveVoice(`voice/${grade}`, buf);
  if (saved.error) return fail(saved.error);
  const r = await post(user, "", { voice: saved.url, dur: Number(form.get("dur")) || 1 });
  return r.error ? fail(r.error) : NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { currentUser, parseStudentId } from "@/lib/auth";
import { store } from "@/lib/store";
import { dateKey } from "@/lib/time";
import { openId } from "@/lib/token";

// 응원 🔥: 같은 학년 친구에게 하루 한 번씩
export async function POST(req) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const { to } = await req.json().catch(() => ({}));
  const id = openId(to);
  const info = id && parseStudentId(id);
  if (!info || info.grade !== me.grade) return NextResponse.json({ error: "응원할 수 없는 친구예요." }, { status: 400 });
  if (id === me.id) return NextResponse.json({ error: "자기 자신은 응원할 수 없어요." }, { status: 400 });
  const today = dateKey();
  const sentKey = `cheered:${me.id}:${today}`;
  if (await store.sismember(sentKey, id)) return NextResponse.json({ ok: true, already: true });
  await store.sadd(sentKey, id);
  const dayKey = `cheersday:${id}:${today}`;
  await Promise.all([store.incr(dayKey), store.hincrby(`user:${id}`, "cheers", 1), store.expire(sentKey, 172800), store.expire(dayKey, 172800)]);
  return NextResponse.json({ ok: true });
}

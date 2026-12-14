import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";
const ok = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ""));

// 급식 좋아요 👍  GET ?date=  → { counts: { "중식|돈까스": 3 }, mine: [...] }
export async function GET(req) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const date = new URL(req.url).searchParams.get("date");
  if (!ok(date)) return NextResponse.json({ error: "날짜 오류" }, { status: 400 });
  const [counts, mine] = await Promise.all([store.hgetall(`likes:${date}`), store.smembers(`liked:${user.id}:${date}`)]);
  const c = {};
  for (const [k, v] of Object.entries(counts || {})) if (Number(v) > 0) c[k] = Number(v);
  return NextResponse.json({ counts: c, mine: (mine || []).map(String) });
}

// POST { date, type, item } → 좋아요 토글
export async function POST(req) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const { date, type, item } = await req.json().catch(() => ({}));
  if (!ok(date) || !["조식", "중식", "석식"].includes(type) || !item || String(item).length > 40) {
    return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });
  }
  const field = `${type}|${String(item)}`;
  const mineKey = `liked:${user.id}:${date}`;
  const liked = await store.sismember(mineKey, field);
  if (liked) { await store.srem(mineKey, field); await store.hincrby(`likes:${date}`, field, -1); }
  else { await store.sadd(mineKey, field); await store.hincrby(`likes:${date}`, field, 1); }
  return NextResponse.json({ ok: true, liked: !liked });
}

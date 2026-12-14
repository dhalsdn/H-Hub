import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { parseStudentId, hashPin, checkPin, createSession } from "@/lib/auth";

export async function POST(req) {
  const { id = "", name = "", pin = "" } = await req.json().catch(() => ({}));
  const sid = String(id).trim();
  if (!parseStudentId(sid)) return NextResponse.json({ error: "학번 5자리를 정확히 입력해 주세요. (예: 20105)" }, { status: 400 });
  if (!/^\d{4}$/.test(String(pin))) return NextResponse.json({ error: "비밀번호는 숫자 4자리예요." }, { status: 400 });

  const user = await store.hgetall(`user:${sid}`);
  if (!user) {
    // 처음 로그인 = 가입
    const nm = String(name).trim();
    if (nm.length < 2 || nm.length > 10) {
      return NextResponse.json({ error: "처음 로그인이에요. 이름을 입력해 주세요.", needName: true }, { status: 400 });
    }
    await store.hset(`user:${sid}`, { name: nm, pin: hashPin(String(pin)) });
  } else if (!checkPin(String(pin), user.pin)) {
    return NextResponse.json({ error: "비밀번호가 맞지 않아요." }, { status: 401 });
  }
  await createSession(sid);
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { currentUser, parseStudentId } from "@/lib/auth";
import { dateKey, weekKey } from "@/lib/time";

// 관리자 기능: 학번 조회 / 비밀번호 초기화 / 계정 삭제
export async function POST(req) {
  const me = await currentUser();
  if (!me?.admin) return NextResponse.json({ error: "관리자만 쓸 수 있어요." }, { status: 403 });
  const { action, id = "" } = await req.json().catch(() => ({}));
  const sid = String(id).trim();
  const info = parseStudentId(sid);
  if (!info) return NextResponse.json({ error: "학번 5자리를 확인해 주세요." }, { status: 400 });
  const user = await store.hgetall(`user:${sid}`);
  if (!user || !user.name) return NextResponse.json({ error: "가입하지 않은 학번이에요." }, { status: 404 });

  if (action === "info") {
    return NextResponse.json({ ok: true, name: String(user.name), hasPin: !!user.pin });
  }
  if (action === "reset") {
    // 비밀번호만 지운다. 기록·이름은 그대로, 기존 로그인은 모두 풀림. 다음 로그인 때 새 비밀번호를 정한다.
    await store.hset(`user:${sid}`, { pin: "", since: Date.now() });
    return NextResponse.json({ ok: true, message: `${user.name}(${sid}) 비밀번호를 초기화했어요. 본인이 다음에 로그인할 때 입력하는 번호가 새 비밀번호가 돼요.` });
  }
  if (action === "delete") {
    // 계정과 이번 주 기록까지 삭제 (남의 학번으로 가입한 경우 등)
    await store.del(`user:${sid}`);
    await store.del(`running:${sid}`);
    await store.del(`total:${sid}`);
    await store.del(`days:${sid}`);
    await store.zrem(`day:${dateKey()}:${info.grade}`, sid);
    await store.zrem(`week:${weekKey()}:${info.grade}`, sid);
    return NextResponse.json({ ok: true, message: `${sid} 계정을 삭제했어요. 이제 이 학번으로 새로 가입할 수 있어요.` });
  }
  return NextResponse.json({ error: "알 수 없는 요청이에요." }, { status: 400 });
}

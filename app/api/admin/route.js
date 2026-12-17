import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { currentUser, parseAnyId, forgetUser } from "@/lib/auth";
import { deleteAccount, findBadClassAccounts, deleteBadClassAccounts, listAccounts } from "@/lib/account";
import { dateKey } from "@/lib/time";
import { setNotice, addEvent, removeEvent, getBoard, clearBoardCache } from "@/lib/board";
import { addSong, removeSong, setSongLink, pinSong, getSongs, getPins, getRequests, approveRequest, rejectRequest, autoLinkAll, importPlaylist } from "@/lib/songs";
import { ytEnabled } from "@/lib/youtube";
import { clearRankCache } from "@/lib/study";

// 관리자 기능: 학번 조회 / 비밀번호 초기화 / 계정 삭제
export async function POST(req) {
  const me = await currentUser();
  if (!me?.admin) return NextResponse.json({ error: "관리자만 쓸 수 있어요." }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const { action, id = "" } = body;

  // 오늘의 노래
  if (String(action).startsWith("song")) {
    let r = { ok: true };
    let message = null;
    if (action === "songAdd") {
      r = await addSong(body);
      if (!r.error) message = r.warn ? `노래를 추가했어요. (${r.warn})` : r.yt && !String(body.url || "").trim() ? "노래를 추가했어요. 유튜브 영상도 자동으로 찾았어요 🎧" : "노래를 추가했어요.";
    }
    else if (action === "songAuto") {
      r = await autoLinkAll();
      if (!r.error) message = r.warn ? `${r.found}곡 링크를 찾았어요. ${r.warn}` : `${r.found}곡의 유튜브 영상을 찾았어요.${r.left ? ` 아직 ${r.left}곡 남았어요. 한 번 더 눌러 주세요.` : ""}`;
    }
    else if (action === "songImport") {
      r = await importPlaylist(body.url);
      if (!r.error) message = `재생목록에서 ${r.added}곡을 추가했어요.${r.skipped ? ` (이미 있는 ${r.skipped}곡은 건너뜀)` : ""}`;
    }
    else if (action === "songLink") r = await setSongLink(String(body.songId || ""), body.url);
    else if (action === "songRemove") await removeSong(String(body.songId || ""));
    else if (action === "songPin") await pinSong(dateKey(), body.songId ? String(body.songId) : null);
    else if (action === "songApprove") r = await approveRequest(String(body.songId || ""));
    else if (action === "songReject") r = await rejectRequest(String(body.songId || ""));
    else if (action !== "songList") return NextResponse.json({ error: "알 수 없는 요청이에요." }, { status: 400 });
    if (r.error) return NextResponse.json({ error: r.error }, { status: 400 });
    clearBoardCache();
    const [songs, pins, requests] = await Promise.all([getSongs(), getPins(), getRequests()]);
    const messages = { songAdd: "노래를 추가했어요.", songRemove: "노래를 지웠어요.", songPin: "오늘의 노래를 바꿨어요.", songApprove: "신청곡을 목록에 넣었어요.", songReject: "신청곡을 거절했어요.", songLink: "링크를 저장했어요." };
    return NextResponse.json({ ok: true, message: message || messages[action] || null, ytReady: ytEnabled(), songs, pinned: pins[dateKey()] || null, requests, board: await getBoard() });
  }

  // 공지·학사일정 (학번 필요 없음)
  if (action === "notice") {
    await setNotice(body.text);
    return NextResponse.json({ ok: true, message: body.text?.trim() ? "공지를 올렸어요." : "공지를 내렸어요.", board: await getBoard() });
  }
  if (action === "addEvent" || action === "removeEvent") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(body.date || "")) || !String(body.title || "").trim()) {
      return NextResponse.json({ error: "날짜와 일정 이름을 입력해 주세요." }, { status: 400 });
    }
    if (action === "addEvent") await addEvent(body.date, body.title);
    else await removeEvent(body.date, body.title);
    return NextResponse.json({ ok: true, message: action === "addEvent" ? "일정을 추가했어요." : "일정을 지웠어요.", board: await getBoard() });
  }

  // 가입 학생 명단 (학년별, 반·번호 순)
  if (action === "roster") return NextResponse.json({ ok: true, ...(await listAccounts(Number(body.grade) || 1)) });

  // 없는 반(7반 이상)으로 가입한 계정 찾기 / 한꺼번에 삭제
  if (action === "badClasses") return NextResponse.json({ ok: true, list: await findBadClassAccounts() });
  if (action === "cleanupClasses") {
    const list = await deleteBadClassAccounts();
    return NextResponse.json({ ok: true, list: [], message: list.length ? `7반 이상 계정 ${list.length}개를 삭제했어요. (${list.map((a) => a.id).join(", ")})` : "지울 계정이 없어요." });
  }

  const sid = String(id).trim();
  const info = parseAnyId(sid);
  if (!info) return NextResponse.json({ error: "학번 5자리를 확인해 주세요." }, { status: 400 });
  const user = await store.hgetall(`user:${sid}`);
  if (!user || !user.name) return NextResponse.json({ error: "가입하지 않은 학번이에요." }, { status: 404 });

  if (action === "info") {
    return NextResponse.json({ ok: true, name: String(user.name), hasPin: !!user.pin });
  }
  if (action === "reset") {
    // 비밀번호만 지운다. 기록·이름은 그대로, 기존 로그인은 모두 풀림. 다음 로그인 때 새 비밀번호를 정한다.
    await store.hset(`user:${sid}`, { pin: "", since: Date.now() }); forgetUser(sid);
    return NextResponse.json({ ok: true, message: `${user.name}(${sid}) 비밀번호를 초기화했어요. 본인이 다음에 로그인할 때 입력하는 번호가 새 비밀번호가 돼요.` });
  }
  if (action === "delete") {
    // 계정과 이번 주 기록까지 삭제 (남의 학번으로 가입한 경우 등)
    await deleteAccount(sid);
    clearRankCache();
    return NextResponse.json({ ok: true, message: `${sid} 계정을 삭제했어요. 이제 이 학번으로 새로 가입할 수 있어요.` });
  }
  return NextResponse.json({ error: "알 수 없는 요청이에요." }, { status: 400 });
}

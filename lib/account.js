// 계정 삭제 (관리자). 남의 학번으로 가입했거나 없는 반으로 가입한 계정을 지울 때 사용.
import { store } from "./store";
import { parseAnyId, forgetUser, MAX_CLASS } from "./auth";
import { dateKey, weekKey } from "./time";
import { clearRankCache } from "./study";
import { removeProfile } from "./profile";

export async function deleteAccount(sid) {
  const info = parseAnyId(sid);
  if (!info) return false;
  await store.del(`user:${sid}`); forgetUser(sid);
  await store.del(`running:${sid}`);
  await store.del(`total:${sid}`);
  await store.del(`days:${sid}`);
  await store.zrem(`day:${dateKey()}:${info.grade}`, sid);
  await store.zrem(`week:${weekKey()}:${info.grade}`, sid);
  await store.hdel(`names:${info.grade}`, sid);
  await removeProfile(sid, info.grade);
  await store.del(`hist:${sid}`);
  await store.del(`subj:${sid}`);
  return true;
}

// 없는 반(7반 이상)으로 가입한 계정 찾기: 학년 명단 + 오늘·이번 주 랭킹에서
export async function findBadClassAccounts() {
  const found = {};
  for (const g of [1, 2, 3]) {
    const [names, day, week] = await Promise.all([
      store.hgetall(`names:${g}`), store.zrevrangeWithScores(`day:${dateKey()}:${g}`, 1000), store.zrevrangeWithScores(`week:${weekKey()}:${g}`, 1000),
    ]);
    const ids = new Set([...Object.keys(names || {}), ...(day || []).map((r) => String(r.member)), ...(week || []).map((r) => String(r.member))]);
    for (const id of ids) {
      const info = parseAnyId(id);
      if (info && info.cls > MAX_CLASS) found[id] = String(names?.[id] || "");
    }
  }
  return Object.entries(found).map(([id, name]) => ({ id, name })).sort((a, b) => a.id.localeCompare(b.id));
}

export async function deleteBadClassAccounts() {
  const list = await findBadClassAccounts();
  for (const a of list) await deleteAccount(a.id);
  clearRankCache();
  return list;
}

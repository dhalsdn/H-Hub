// 저장소: Vercel에 Upstash Redis(KV)가 연결돼 있으면 그걸 쓰고,
// 없으면(로컬 테스트) 메모리에 저장한다. 메모리 저장은 서버를 끄면 사라진다.
import { Redis } from "@upstash/redis";

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

function memoryStore() {
  const g = globalThis;
  if (!g.__hhubMem) g.__hhubMem = { kv: new Map(), hash: new Map(), zset: new Map(), set: new Map() };
  const m = g.__hhubMem;
  return {
    async get(k) { return m.kv.has(k) ? m.kv.get(k) : null; },
    async set(k, v) { m.kv.set(k, v); },
    async del(k) { m.kv.delete(k); m.hash.delete(k); m.set.delete(k); },
    async incrby(k, n) { const v = (m.kv.get(k) || 0) + n; m.kv.set(k, v); return v; },
    async hset(k, obj) { m.hash.set(k, { ...(m.hash.get(k) || {}), ...obj }); },
    async hgetall(k) { return m.hash.get(k) || null; },
    async zincrby(k, n, member) {
      const z = m.zset.get(k) || new Map();
      z.set(member, (z.get(member) || 0) + n);
      m.zset.set(k, z);
    },
    async zrem(k, member) { m.zset.get(k)?.delete(member); },
    async hdel(k, field) { const h = m.hash.get(k); if (h) delete h[field]; },
    async zscore(k, member) { return m.zset.get(k)?.get(member) ?? null; },
    async zrevrangeWithScores(k, count) {
      const z = m.zset.get(k) || new Map();
      return [...z.entries()].sort((a, b) => b[1] - a[1]).slice(0, count)
        .map(([member, score]) => ({ member, score }));
    },
    async sadd(k, member) { const s = m.set.get(k) || new Set(); s.add(member); m.set.set(k, s); },
    async smembers(k) { return [...(m.set.get(k) || [])]; },
  };
}

function redisStore() {
  const r = new Redis({ url, token });
  return {
    get: (k) => r.get(k),
    set: (k, v) => r.set(k, v),
    del: (k) => r.del(k),
    incrby: (k, n) => r.incrby(k, n),
    hset: (k, obj) => r.hset(k, obj),
    hgetall: (k) => r.hgetall(k),
    zincrby: (k, n, member) => r.zincrby(k, n, member),
    zscore: (k, member) => r.zscore(k, member),
    zrem: (k, member) => r.zrem(k, member),
    hdel: (k, field) => r.hdel(k, field),
    async zrevrangeWithScores(k, count) {
      const arr = await r.zrange(k, 0, count - 1, { rev: true, withScores: true });
      const out = [];
      for (let i = 0; i < arr.length; i += 2) out.push({ member: String(arr[i]), score: Number(arr[i + 1]) });
      return out;
    },
    sadd: (k, member) => r.sadd(k, member),
    smembers: (k) => r.smembers(k),
  };
}

export const store = url && token ? redisStore() : memoryStore();
export const usingMemory = !(url && token);

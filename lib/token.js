// 랭킹에 학번을 드러내지 않으려고, 응원할 때는 학번을 암호화한 토큰을 쓴다.
// 같은 학번은 항상 같은 토큰이 되도록(IV를 학번에서 만듦) 해서 캐시·기기 저장이 가능하다.
import crypto from "crypto";

const secret = process.env.HHUB_SECRET || process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "hhub-local-dev";
const key = crypto.createHash("sha256").update("hhub-token:" + secret).digest();

export function sealId(id) {
  const iv = crypto.createHmac("sha256", key).update(String(id)).digest().subarray(0, 16);
  const c = crypto.createCipheriv("aes-256-cbc", key, iv);
  return Buffer.concat([iv, c.update(String(id)), c.final()]).toString("base64url");
}

export function openId(token) {
  try {
    const buf = Buffer.from(String(token), "base64url");
    const iv = buf.subarray(0, 16);
    const d = crypto.createDecipheriv("aes-256-cbc", key, iv);
    const id = Buffer.concat([d.update(buf.subarray(16)), d.final()]).toString();
    // 위조 방지: 다시 봉인했을 때 같은 토큰이어야 한다
    return sealId(id) === token ? id : null;
  } catch { return null; }
}

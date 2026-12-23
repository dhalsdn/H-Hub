// 톡방 사진 저장. 사진은 용량이 커서 Redis가 아니라 Vercel Blob에 저장한다.
// Blob 연결 정보(BLOB_STORE_ID 또는 예전 방식 BLOB_READ_WRITE_TOKEN)가 없고 로컬 테스트(메모리 저장소)일 때만 서버 메모리에 저장한다.
import crypto from "crypto";
import { usingMemory } from "./store";

const MAX_BYTES = 2 * 1024 * 1024;
const local = globalThis.__hhubImg || (globalThis.__hhubImg = new Map());

// Vercel에서 Blob을 연결하면 BLOB_STORE_ID(새 방식, OIDC 인증) 또는 BLOB_READ_WRITE_TOKEN(예전 방식)이 생긴다
const blobReady = () => !!(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
export const photoReady = () => blobReady() || usingMemory;

// 파일 앞부분으로 실제 이미지 형식을 확인한다 (확장자/타입 정보는 믿지 않음)
function sniff(buf) {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}

// 사진 주소는 우리 Blob 저장소나 로컬 경로만 허용한다
export function safeImg(url) {
  const s = String(url || "");
  if (/^\/api\/chat\/img\/[a-f0-9]{24}$/.test(s)) return s;
  try {
    const u = new URL(s);
    if (u.protocol === "https:" && u.hostname.endsWith(".blob.vercel-storage.com")) return s;
  } catch {}
  return null;
}

export function checkPhoto(buf) {
  if (!buf?.length) return { error: "사진을 골라 주세요." };
  if (buf.length > MAX_BYTES) return { error: "사진이 너무 커요. (최대 2MB)" };
  if (!sniff(buf)) return { error: "JPG, PNG, WEBP 사진만 보낼 수 있어요." };
  return { ok: true };
}

// folder 예: "chat/2", "profile/2"
export async function savePhoto(folder, buf) {
  const bad = checkPhoto(buf);
  if (bad.error) return bad;
  const type = sniff(buf);
  const ext = type.split("/")[1].replace("jpeg", "jpg");
  if (blobReady()) {
    try {
      const { put } = await import("@vercel/blob");
      const b = await put(`${folder}/${Date.now()}.${ext}`, buf, { access: "public", addRandomSuffix: true, contentType: type });
      return { url: b.url };
    } catch (e) {
      console.error("blob put", e?.message);
      return { error: "사진을 저장하지 못했어요. 잠시 후 다시 해 주세요." };
    }
  }
  if (!usingMemory) return { error: "사진 저장소가 아직 연결되지 않았어요. 관리자에게 알려 주세요." };
  const id = crypto.randomBytes(12).toString("hex");
  local.set(id, { type, buf });
  return { url: `/api/chat/img/${id}` };
}

export function localPhoto(id) { return local.get(id) || null; }

// 메시지를 지우거나 오래된 메시지가 밀려날 때 사진도 같이 지운다
export async function deletePhotos(urls) {
  const list = urls.filter(Boolean);
  if (!list.length) return;
  const blobs = list.filter((u) => u.startsWith("https://"));
  for (const u of list) { const m = u.match(/\/api\/chat\/img\/([a-f0-9]{24})$/); if (m) local.delete(m[1]); }
  if (blobs.length && blobReady()) {
    try { const { del } = await import("@vercel/blob"); await del(blobs); } catch (e) { console.error("blob del", e?.message); }
  }
}

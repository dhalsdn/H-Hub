// 로컬 테스트 전용: 메모리에 저장한 톡방 사진을 보여 준다
import { localPhoto } from "@/lib/chatimg";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req, { params }) {
  if (!(await currentUser())) return new Response("로그인이 필요해요.", { status: 401 });
  const { id } = await params;
  const p = localPhoto(id);
  if (!p) return new Response("없음", { status: 404 });
  return new Response(p.buf, { headers: { "Content-Type": p.type, "Cache-Control": "no-store" } });
}

import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { pingStudy } from "@/lib/study";

export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const running = await pingStudy(user.id);
  return NextResponse.json({ running, now: Date.now() });
}

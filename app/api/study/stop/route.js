import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { stopStudy } from "@/lib/study";

export async function POST() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  const added = await stopStudy(user.id, user.grade);
  return NextResponse.json({ added });
}

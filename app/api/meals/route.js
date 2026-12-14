import { NextResponse } from "next/server";
import { monthMeals } from "@/lib/meals";

export const dynamic = "force-dynamic";
// NEIS(한국 서버)를 부르는 곳이라 서울 리전에서 실행 (해외 접속 차단·지연 대비)
export const preferredRegion = "icn1";

// GET /api/meals?month=2026-12
export async function GET(req) {
  const month = new URL(req.url).searchParams.get("month") || "";
  if (!/^\d{4}-\d{2}$/.test(month)) return NextResponse.json({ error: "month=YYYY-MM" }, { status: 400 });
  const data = await monthMeals(month);
  // 성공했을 때만 10분 캐시 (실패 결과가 캐시에 남지 않게)
  const headers = data.source === "ok" ? { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } : { "Cache-Control": "no-store" };
  return NextResponse.json(data, { headers });
}

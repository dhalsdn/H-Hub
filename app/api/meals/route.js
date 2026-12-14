import { NextResponse } from "next/server";
import { monthMeals } from "@/lib/meals";

export const dynamic = "force-dynamic";

// GET /api/meals?month=2026-12
export async function GET(req) {
  const month = new URL(req.url).searchParams.get("month") || "";
  if (!/^\d{4}-\d{2}$/.test(month)) return NextResponse.json({ error: "month=YYYY-MM" }, { status: 400 });
  const data = await monthMeals(month);
  return NextResponse.json(data, { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } });
}

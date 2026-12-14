// 교육청 NEIS 오픈 API에서 급식을 가져온다. Vercel 환경변수 NEIS_API_KEY가 있어야 동작한다.
// 키 신청: https://open.neis.go.kr → 인증키 신청 (무료)
const BASE = "https://open.neis.go.kr/hub";
export const OFFICE = process.env.NEIS_OFFICE_CODE || "C10"; // 부산광역시교육청
const SCHOOL_NAME = process.env.NEIS_SCHOOL_NAME || "해운대고등학교";
const TYPE = { 1: "조식", 2: "중식", 3: "석식" };

export const hasNeisKey = () => !!process.env.NEIS_API_KEY;

async function call(service, params) {
  const q = new URLSearchParams({ Type: "json", pIndex: "1", pSize: "100", KEY: process.env.NEIS_API_KEY || "", ...params });
  let res;
  try {
    res = await fetch(`${BASE}/${service}?${q}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  } catch (e) {
    throw new Error(`NEIS 서버에 연결하지 못했어요 (${e.name || "network"})`); // 주소(키 포함)는 메시지에 넣지 않는다
  }
  if (!res.ok) throw new Error(`NEIS HTTP ${res.status}`);
  const text = await res.text();
  try { return JSON.parse(text); } catch { throw new Error("NEIS 응답이 JSON이 아니에요 (접속 차단 가능성)"); }
}

// 응답에서 row 목록 꺼내기. "해당하는 데이터가 없습니다"(INFO-200)는 빈 목록.
export function rowsOf(json, service) {
  const block = json?.[service];
  if (!Array.isArray(block)) {
    const code = json?.RESULT?.CODE;
    if (code === "INFO-200") return [];
    throw new Error(`NEIS ${code || "응답 오류"}: ${json?.RESULT?.MESSAGE || ""}`);
  }
  return block.find((b) => b.row)?.row || [];
}

export async function schoolCode() {
  if (process.env.NEIS_SCHOOL_CODE) return process.env.NEIS_SCHOOL_CODE;
  const rows = rowsOf(await call("schoolInfo", { ATPT_OFCDC_SC_CODE: OFFICE, SCHUL_NM: SCHOOL_NAME }), "schoolInfo");
  const hit = rows.find((r) => r.SCHUL_NM === SCHOOL_NAME) || rows[0];
  if (!hit) throw new Error("NEIS에서 학교를 찾지 못했어요");
  return hit.SD_SCHUL_CODE;
}

// "돈육김치찌개 (5.6.9.10.13.)<br/>쌀밥" → [{ name: "돈육김치찌개", allergy: [5,6,9,10,13] }, ...]
export function parseDishes(text) {
  return String(text || "")
    .split(/<br\s*\/?>/i)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const nums = [];
      let name = s.replace(/\(([\d.\s]+)\)/g, (_, g) => { nums.push(...g.split(".").map(Number).filter(Boolean)); return ""; });
      name = name.replace(/\((?:해|완|산)\)/g, "").replace(/[*#]+/g, "").replace(/\s{2,}/g, " ").trim();
      return { name, allergy: [...new Set(nums)] };
    })
    .filter((d) => d.name);
}

// rows → { "2026-12-14": { 조식: { menu, allergy, kcal }, ... } }
export function mealsFromRows(rows) {
  const out = {};
  for (const r of rows) {
    const ymd = String(r.MLSV_YMD);
    const date = `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`;
    const type = TYPE[Number(r.MMEAL_SC_CODE)] || r.MMEAL_SC_NM;
    if (!type) continue;
    const dishes = parseDishes(r.DDISH_NM);
    const kcal = parseFloat(String(r.CAL_INFO || "").replace(/[^\d.]/g, ""));
    (out[date] ||= {})[type] = {
      menu: dishes.map((d) => d.name),
      allergy: dishes.map((d) => d.allergy),
      ...(kcal ? { kcal: Math.round(kcal) } : {}),
    };
  }
  return out;
}

// month: "2026-12"
export async function fetchMonth(month, code) {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const ym = `${y}${String(m).padStart(2, "0")}`;
  const json = await call("mealServiceDietInfo", {
    ATPT_OFCDC_SC_CODE: OFFICE, SD_SCHUL_CODE: code, MLSV_FROM_YMD: `${ym}01`, MLSV_TO_YMD: `${ym}${last}`,
  });
  return mealsFromRows(rowsOf(json, "mealServiceDietInfo"));
}

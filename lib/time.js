// 모든 날짜·시간은 한국 시간(KST, UTC+9) 기준
const KST = 9 * 60 * 60 * 1000;

export function kstNow(ms = Date.now()) {
  return new Date(ms + KST); // getUTC* 메서드로 한국 시각을 읽는다
}

export function dateKey(ms = Date.now()) {
  return kstNow(ms).toISOString().slice(0, 10); // 2026-12-14
}

// 그 주 월요일 날짜를 주간 키로 사용
export function weekKey(ms = Date.now()) {
  const d = kstNow(ms);
  const day = (d.getUTCDay() + 6) % 7; // 월=0 ... 일=6
  return dateKey(ms - day * 86400000);
}

export function prevDateKey(key) {
  const d = new Date(key + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

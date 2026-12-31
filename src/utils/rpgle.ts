/** ตรวจสอบว่าสตริงประกอบด้วยอักขระ ASCII ล้วนหรือไม่ */
function isAscii(s: string): boolean {
  for (let i = 0; i < s.length; i += 1) {
    if (s.charCodeAt(i) > 0x7f) return false;
  }
  return true;
}

/**
 * ตัดสตริงตามตำแหน่งและจำนวนตัวอักษร (รองรับอักขระหลายไบต์เหมือน []rune ใน Go)
 */
export function safeSubstrRune(s: string, start: number, length: number): string {
  if (start < 0) {
    start = 0;
  }

  // Fast path: สำหรับ ASCII ทุก UTF-16 code unit เท่ากับ 1 rune จึงไม่ต้อง allocate Array.from(s)
  if (isAscii(s)) {
    if (start >= s.length) {
      return "";
    }
    const end = Math.min(start + length, s.length);
    return s.slice(start, end);
  }

  const runes = Array.from(s);
  const totalRunes = runes.length;

  if (start >= totalRunes) {
    return "";
  }

  let end = start + length;
  if (end > totalRunes) {
    end = totalRunes;
  }

  return runes.slice(start, end).join("");
}

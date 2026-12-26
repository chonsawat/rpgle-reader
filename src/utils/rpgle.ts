/**
 * ตัดสตริงตามตำแหน่งและจำนวนตัวอักษร (รองรับอักขระหลายไบต์เหมือน []rune ใน Go)
 */
export function safeSubstrRune(s: string, start: number, length: number): string {
    const runes = Array.from(s);
    const totalRunes = runes.length;

    if (start < 0) {
        start = 0;
    }
    if (start >= totalRunes) {
        return "";
    }

    let end = start + length;
    if (end > totalRunes) {
        end = totalRunes;
    }

    return runes.slice(start, end).join('');
}

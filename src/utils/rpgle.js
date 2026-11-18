/**
 * ตัดสตริงตามตำแหน่งและจำนวนตัวอักษร (รองรับอักขระหลายไบต์เหมือน []rune ใน Go)
 */
export function safeSubstrRune(s, start, length) {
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

/**
 * กรองค่าที่ซ้ำกันในอาร์เรย์โดยรักษาลำดับเดิมไว้
 */
export function unique(arr) {
    return [...new Set(arr)];
}

/**
 * จัดรูปแบบตัวเลขให้มีเลข 0 นำหน้า 3 หลัก (เทียบเท่า %03d ใน Go)
 */
export function pad3(num) {
    const sign = num < 0 ? '-' : '';
    const absStr = Math.abs(num).toString().padStart(3, '0');
    return sign + absStr;
}

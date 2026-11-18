const fs = require('fs');
const readline = require('readline');

/**
 * ตัดสตริงตามตำแหน่งและจำนวนตัวอักษร (รองรับอักขระหลายไบต์เหมือน []rune ใน Go)
 */
function safeSubstrRune(s, start, length) {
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
function unique(arr) {
    return [...new Set(arr)];
}

/**
 * จัดรูปแบบตัวเลขให้มีเลข 0 นำหน้า 3 หลัก (เทียบเท่า %03d ใน Go)
 */
function pad3(num) {
    const sign = num < 0 ? '-' : '';
    const absStr = Math.abs(num).toString().padStart(3, '0');
    return sign + absStr;
}

async function main() {
    const filePath = './input/CL1022.rpgle';

    if (!fs.existsSync(filePath)) {
        return;
    }

    const fileStream = fs.createReadStream(filePath, { encoding: 'utf8' });
    const rl = readline.createInterface({
        input: fileStream,
        crlfDelay: Infinity
    });

    const scopeStack = []; // ใช้ Array แทน container/list
    let countLine = 0;
    let scope = 0;
    const words = [];
    let nodeLevel = 0;

    try {
        for await (const line of rl) {
            countLine += 1;
            const text = line.toUpperCase();

            // ใช้ Array.from(text).length เพื่อให้นับจำนวนตัวอักษรตรงกับ rune หรือใช้ text.length ตามตรรกะเดิม
            if (text.length > 25 && text.length > 6) {
                if (safeSubstrRune(text, 6, 1) !== "*") {
                    const operator = safeSubstrRune(text, 25, 10).trim();

                    if (
                        safeSubstrRune(operator, 0, 2) === "IF" ||
                        safeSubstrRune(operator, 0, 2) === "DO" ||
                        safeSubstrRune(operator, 0, 6) === "SELECT"
                    ) {
                        scope += 1;
                        nodeLevel += 1;
                        const tabs = "\t".repeat(Math.max(0, scope));
                        console.log(`\n${tabs}           CL0N01Factor1+++++++Opcode(e)+Factor2+++++++Result++++++++Len++D+HiLoEq`);
                        
                        scopeStack.push(`NODE${nodeLevel}["`);
                    }

                    words.push(operator);
                    const tabs = "\t".repeat(Math.max(0, scope));
                    const specChar = safeSubstrRune(text, 5, 1);
                    console.log(`${tabs}${specChar}${pad3(scope)}: ${text}`);

                    if (safeSubstrRune(operator, 0, 3) === "END" && safeSubstrRune(operator, 0, 5) !== "ENDSR") {
                        scope -= 1;
                        if (scopeStack.length > 0) {
                            scopeStack.pop();
                        }
                    }
                }
            }
        }

        const uniqueStrings = unique(words);
        // แสดงผลในรูปแบบคล้าย Slice ของ Go: [ITEM1 ITEM2 ...]
        console.log(`[${uniqueStrings.join(' ')}]`);

    } catch (err) {
        throw err;
    }
}

main();

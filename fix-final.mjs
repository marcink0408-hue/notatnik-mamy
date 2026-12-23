import fs from 'fs';

const path = 'c:/Users/Dom/Desktop/notatnik/src/lib/parsers/receiptParser.ts';
let c = fs.readFileSync(path, 'utf8');

// Remove duplicate extractPłatność (keep the first one)
const plMatches = [...c.matchAll(/function extractPłatność/g)];
console.log('extractPłatność count:', plMatches.length);
if (plMatches.length > 1) {
  let firstIdx = c.indexOf('function extractPłatność');
  let secondIdx = c.indexOf('function extractPłatność', firstIdx + 1);
  // Find end of second function
  let braceCount = 0;
  let end = secondIdx;
  for (let i = secondIdx; i < c.length; i++) {
    if (c[i] === '{') braceCount++;
    if (c[i] === '}') braceCount--;
    if (braceCount === 0 && i > secondIdx) {
      end = i + 1;
      while (end < c.length && (c[end] === '\n' || c[end] === '\r')) end++;
      break;
    }
  }
  c = c.substring(0, secondIdx) + c.substring(end);
  console.log('Removed duplicate extractPłatność');
}

// Fix extractDate to return ParsedField<string>
const dateStart = c.indexOf('function extractDate');
if (dateStart >= 0) {
  let braceCount = 0;
  let dateEnd = dateStart;
  for (let i = dateStart; i < c.length; i++) {
    if (c[i] === '{') braceCount++;
    if (c[i] === '}') braceCount--;
    if (braceCount === 0 && i > dateStart) {
      dateEnd = i + 1;
      while (dateEnd < c.length && (c[dateEnd] === '\n' || c[dateEnd] === '\r')) dateEnd++;
      break;
    }
  }
  const newDateFunc = `function extractDate(lines: string[]): ParsedField<string> {
  // Szukaj daty w linii z oznaczeniem "data" (data transakcji, nie systemowa)
  for (const line of lines) {
    const low = line.toLowerCase();
    if (/data\\s*(transakcji|zakupu|wydania)?/i.test(low) || /data\\s*[:]/i.test(low)) {
      const m = line.match(/(\\d{1,2}[.\\/-]\\d{1,2}[.\\/-]\\d{2,4})/);
      if (m) {
        const iso = toDate(m[1]);
        if (iso) return pole(iso, true);
      }
    }
  }
  // Fallback: pierwsza znaleziona data w tekście
  for (const line of lines) {
    const m = line.match(/(\\d{1,2}[.\\/-]\\d{1,2}[.\\/-]\\d{2,4})/);
    if (m) {
      const iso = toDate(m[1]);
      if (iso) return pole(iso, false);
    }
  }
  return pole(null, false);
}`;
  c = c.substring(0, dateStart) + newDateFunc + c.substring(dateEnd);
  console.log('Fixed extractDate');
}

// Fix extractTime to return ParsedField<string>
const timeStart = c.indexOf('function extractTime');
if (timeStart >= 0) {
  let braceCount = 0;
  let timeEnd = timeStart;
  for (let i = timeStart; i < c.length; i++) {
    if (c[i] === '{') braceCount++;
    if (c[i] === '}') braceCount--;
    if (braceCount === 0 && i > timeStart) {
      timeEnd = i + 1;
      while (timeEnd < c.length && (c[timeEnd] === '\n' || c[timeEnd] === '\r')) timeEnd++;
      break;
    }
  }
  const newTimeFunc = `function extractTime(lines: string[]): ParsedField<string> {
  for (const line of lines) {
    const m = line.match(/(\\d{1,2}:\\d{2})/);
    if (m) {
      return pole(parseTime(m[1]) ?? null, true);
    }
  }
  return pole(null, false);
}`;
  c = c.substring(0, timeStart) + newTimeFunc + c.substring(timeEnd);
  console.log('Fixed extractTime');
}

// Fix all pole(null, false) that should be pole("", false) for string fields
// But we need to be careful - pole(null, false) returns ParsedField<null>
// For string fields, use pole("", false)

// extractSklep, extractNip, extractNumerDokumentu, extractPłatność already return ParsedField<string>
// but they use pole(null, false) which returns ParsedField<null>
// Change pole(null, false) to pole("", false) in these functions

c = c.replace('return pole(null, false);\n}\n\n// ---------- Wykrywanie NIP', 'return pole("", false);\n}\n\n// ---------- Wykrywanie NIP');
c = c.replace('return pole(null, false);\n}\n\n// ---------- Wykrywanie numeru', 'return pole("", false);\n}\n\n// ---------- Wykrywanie numeru');
c = c.replace('return pole(null, false);\n}\n\n// ---------- Parsowanie pozycji', 'return pole("", false);\n}\n\n// ---------- Parsowanie pozycji');

// Lines 492-493: adres and godzina are optional fields
// They are assigned from extractAddress and extractTime which may return ParsedField<string>
// but adres and godzina in ReceiptOcrParsed are optional ParsedField<string>
// Let me check what's at line 492-493

fs.writeFileSync(path, c, 'utf8');
console.log('Done');

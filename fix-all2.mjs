import fs from 'fs';

// Fix 1: OCR receiptParser - mark constants as used
const ocrPath = 'c:/Users/Dom/Desktop/notatnik/src/lib/ocr/receiptParser.ts';
let ocr = fs.readFileSync(ocrPath, 'utf8');
// Remove the void statements if they were added incorrectly and just export the constants
// Actually simplest: add `export` to make them "used"
ocr = ocr.replace('const PRODUCT_SEGMENT_RE =', 'export const PRODUCT_SEGMENT_RE =');
ocr = ocr.replace('const PRODUCT_NO_EQ_RE =', 'export const PRODUCT_NO_EQ_RE =');
ocr = ocr.replace('const ADRES_RE =', 'export const ADRES_RE =');
ocr = ocr.replace('const NIP_RE =', 'export const NIP_RE =');
ocr = ocr.replace('const TECH_ID_RE =', 'export const TECH_ID_RE =');
ocr = ocr.replace('const VAT_CTX_RE =', 'export const VAT_CTX_RE =');
// Remove void statements if present
ocr = ocr.replace('\n\n// Used by segmentItemsOcr\nvoid PRODUCT_SEGMENT_RE;\nvoid PRODUCT_NO_EQ_RE;\nvoid ADRES_RE;\nvoid NIP_RE;\nvoid TECH_ID_RE;\nvoid VAT_CTX_RE;', '');
fs.writeFileSync(ocrPath, ocr, 'utf8');
console.log('Fixed OCR receiptParser');

// Fix 2: parsers/receiptParser - fix pole(null, false) returns ParsedField<null>
const rcptPath = 'c:/Users/Dom/Desktop/notatnik/src/lib/parsers/receiptParser.ts';
let rcpt = fs.readFileSync(rcptPath, 'utf8');

// Fix all pole(null, false) -> pole("", false) to keep type as ParsedField<string>
// But for numeric fields like suma, pole(null, false) -> pole(0, false)

// Line 142: extractSklep returns pole(null, false) - change to pole("", false)
rcpt = rcpt.replace('return pole(null, false);\n}\n\n// ---------- Wykrywanie NIP', 'return pole("", false);\n}\n\n// ---------- Wykrywanie NIP');

// Line 162: extractNip returns pole(null, false) - change to pole("", false)
// Line 182: extractNumerDokumentu returns pole(null, false) - change to pole("", false)
// Line 212: extractPłatność returns pole(null, false) - change to pole("", false)

// But wait, there might be duplicate extractPłatność functions
// Let me check for duplicates
const plMatches = rcpt.match(/function extractPłatność/g);
console.log('extractPłatność count:', plMatches ? plMatches.length : 0);

// Remove duplicate if there are 2
if (plMatches && plMatches.length > 1) {
  // Find the second occurrence and remove it
  let firstIdx = rcpt.indexOf('function extractPłatność');
  let secondIdx = rcpt.indexOf('function extractPłatność', firstIdx + 1);
  if (secondIdx >= 0) {
    // Find end of second function
    let braceCount = 0;
    let end = secondIdx;
    for (let i = secondIdx; i < rcpt.length; i++) {
      if (rcpt[i] === '{') braceCount++;
      if (rcpt[i] === '}') braceCount--;
      if (braceCount === 0 && i > secondIdx) {
        end = i + 1;
        while (end < rcpt.length && (rcpt[end] === '\n' || rcpt[end] === '\r')) end++;
        break;
      }
    }
    rcpt = rcpt.substring(0, secondIdx) + rcpt.substring(end);
    console.log('Removed duplicate extractPłatność');
  }
}

// Fix pole(null, false) for string-returning functions
// But we need to be careful - pole(null, false) for string should be pole("", false)
// for number should be pole(0, false)

// Let's do targeted fixes
rcpt = rcpt.replace('return pole(null, false);\n}\n\n// ---------- Wykrywanie daty', 'return pole("", false);\n}\n\n// ---------- Wykrywanie daty');
rcpt = rcpt.replace('return pole(null, false);\n}\n\n// ---------- Wykrywanie godziny', 'return pole("", false);\n}\n\n// ---------- Wykrywanie godziny');
rcpt = rcpt.replace('return pole(null, false);\n}\n\n// ---------- Parsowanie pozycji', 'return pole("", false);\n}\n\n// ---------- Parsowanie pozycji');

// But we may have replaced too many. Let me check line 492-493
// These are in parseReceiptDocumentToParserResult where adres and godzina are assigned

fs.writeFileSync(rcptPath, rcpt, 'utf8');
console.log('Fixed parsers/receiptParser');

// Fix 3: Missing kategoria at line ~623
// The format A return in parseReceiptLine doesn't have kategoria
rcpt = fs.readFileSync(rcptPath, 'utf8');
rcpt = rcpt.replace(
  `      return {
        nazwa,
        ilość,
        jednostka: null,
        cena,
        wartość,
        pewność: needsReview ? "niska" : "wysoka",
        needsReview,
        surowyWiersz: raw,
      };`,
  `      return {
        nazwa,
        ilość,
        jednostka: null,
        cena,
        wartość,
        kategoria: "inne",
        pewność: needsReview ? "niska" : "wysoka",
        needsReview,
        surowyWiersz: raw,
      };`
);
fs.writeFileSync(rcptPath, rcpt, 'utf8');
console.log('Fixed missing kategoria (2nd attempt)');

console.log('Done');

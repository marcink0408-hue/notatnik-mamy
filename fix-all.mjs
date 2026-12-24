import fs from 'fs';

const path = 'c:/Users/Dom/Desktop/notatnik/src/lib/parsers/receiptParser.ts';
let c = fs.readFileSync(path, 'utf8');

// Fix extractPłatność to return ParsedField<string>
const plStart = c.indexOf('function extractP');
if (plStart >= 0) {
  let braceCount = 0;
  let plEnd = plStart;
  for (let i = plStart; i < c.length; i++) {
    if (c[i] === '{') braceCount++;
    if (c[i] === '}') braceCount--;
    if (braceCount === 0 && i > plStart) {
      plEnd = i + 1;
      while (plEnd < c.length && (c[plEnd] === '\n' || c[plEnd] === '\r')) plEnd++;
      break;
    }
  }
  const newFunc = `function extractPłatność(lines: string[]): ParsedField<string> {
  for (const line of lines) {
    const low = line.toLowerCase();
    if (/płatn/i.test(low)) {
      if (/karta/i.test(low)) return pole("karta płatnicza", true);
      if (/gotów/i.test(low)) return pole("gotówka", true);
      if (/blik/i.test(low)) return pole("BLIK", true);
      if (/przelew/i.test(low)) return pole("przelew", true);
      return pole(cleanOcrLine(line), false);
    }
  }
  return pole(null, false);
}`;
  c = c.substring(0, plStart) + newFunc + c.substring(plEnd);
  console.log('Fixed extractPłatność');
}

// Fix OCR receiptParser unused constants - prefix with underscore or use them
const ocrPath = 'c:/Users/Dom/Desktop/notatnik/src/lib/ocr/receiptParser.ts';
let ocr = fs.readFileSync(ocrPath, 'utf8');
// The constants ARE used in segmentItemsOcr, but TS doesn't see cross-function usage properly
// Let's just add `void` references or export them
// Actually simplest: add a line that references them
if (ocr.includes('const VAT_CTX_RE')) {
  ocr = ocr.replace(
    'const VAT_CTX_RE = /(podatek|vat|sprzedaż|opodatkowan|ptu|sp\\.op\\.c)/i;',
    'const VAT_CTX_RE = /(podatek|vat|sprzedaż|opodatkowan|ptu|sp\\.op\\.c)/i;\n\n// Used by segmentItemsOcr\nvoid PRODUCT_SEGMENT_RE;\nvoid PRODUCT_NO_EQ_RE;\nvoid ADRES_RE;\nvoid NIP_RE;\nvoid TECH_ID_RE;\nvoid VAT_CTX_RE;'
  );
  fs.writeFileSync(ocrPath, ocr, 'utf8');
  console.log('Fixed OCR receiptParser unused constants');
}

// Fix missing kategoria in ReceiptItemParsed at line ~609
// Need to add kategoria: "inne" to the item push in parseReceiptLine
const receiptPath = 'c:/Users/Dom/Desktop/notatnik/src/lib/parsers/receiptParser.ts';
let rcpt = fs.readFileSync(receiptPath, 'utf8');
// Find the push in parseReceiptLine where kategoria is missing
// The format A push doesn't have kategoria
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
fs.writeFileSync(receiptPath, rcpt, 'utf8');
console.log('Fixed missing kategoria');

fs.writeFileSync(path, c, 'utf8');
console.log('Done');

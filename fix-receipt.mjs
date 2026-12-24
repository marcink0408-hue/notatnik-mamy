import fs from 'fs';

const path = 'c:/Users/Dom/Desktop/notatnik/src/lib/ocr/receiptParser.ts';
let c = fs.readFileSync(path, 'utf8');
const EOL = '\r\n';

// Step 1: Add module-level constants after import block
const importBlock = `import { applyStoreCorrections } from "./storeProfiles";${EOL}${EOL}const SUMA_KEYWORDS = [`;
const newBlock = `import { applyStoreCorrections } from "./storeProfiles";${EOL}${EOL}const PRODUCT_SEGMENT_RE =
  /(?<name>[A-ZĄĆĘŁŃÓŚŹŻ][A-ZĄĆĘŁŃÓŚŹŻ0-9 ,.&\-()'’]+?)\s+(?<qty>\d+[.,]\d+|\d+)\s*[×x\*]\s*(?<price>\d+[.,]\d{1,4})\s*(?:zł|pln)?\s*=\s*(?<total>\d+[.,]\d{1,4})\s*(?:zł|pln)?/gi;

const PRODUCT_NO_EQ_RE =
  /(?<name>[A-ZĄĆĘŁŃÓŚŹŻ][A-ZĄĆĘŁŃÓŚŹŻ0-9 ,.&\-()'’]+?)\s+(?<qty>\d+[.,]\d+|\d+)\s+(?:kg|szt|szt\.\s?)?\s+(?<price>\d+[.,]\d{1,4})\s+(?<total>\d+[.,]\d{1,4})/gi;

const ADRES_RE = /^ul\.\s|^al\.\s|^pl\.\s|\d{2}-\d{3}/;
const NIP_RE = /\b\d{2}[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}\b|\b\d{10}\b/;
const TECH_ID_RE = /\b[A-F0-9]{20,}\b/;
const VAT_CTX_RE = /(podatek|vat|sprzedaż|opodatkowan|ptu|sp\.op\.c)/i;

const SUMA_KEYWORDS = [`;

if (c.includes(importBlock)) {
  c = c.replace(importBlock, newBlock);
  console.log('Added module-level constants');
} else {
  console.log('WARNING: importBlock not found');
}

// Step 2: Remove isNonProductOcr function
const isNPStart = c.indexOf('function isNonProductOcr');
if (isNPStart >= 0) {
  let braceCount = 0;
  let isNPEnd = isNPStart;
  for (let i = isNPStart; i < c.length; i++) {
    if (c[i] === '{') braceCount++;
    if (c[i] === '}') braceCount--;
    if (braceCount === 0 && i > isNPStart) {
      isNPEnd = i + 1;
      while (isNPEnd < c.length && (c[isNPEnd] === '\n' || c[isNPEnd] === '\r')) isNPEnd++;
      break;
    }
  }
  c = c.substring(0, isNPStart) + c.substring(isNPEnd);
  console.log('Removed isNonProductOcr');
}

// Step 3: Remove duplicate constants inside parseOcrSpaceOverlay
const dupStart = c.indexOf(`  const PRODUCT_SEGMENT_RE =${EOL}  /(?<name>`);
if (dupStart >= 0) {
  let dupEnd = dupStart;
  let found = false;
  for (let i = dupStart; i < c.length; i++) {
    if (c[i] === '\n') {
      let lineStart = i + 1;
      while (lineStart < c.length && (c[lineStart] === ' ' || c[lineStart] === '\t')) lineStart++;
      let rest = c.substring(lineStart, lineStart + 20);
      if (rest.startsWith('function ') || rest.startsWith('const ') || rest.startsWith('export ') || rest.startsWith('}')) {
        dupEnd = lineStart;
        found = true;
        break;
      }
    }
  }
  if (found) {
    c = c.substring(0, dupStart) + c.substring(dupEnd);
    console.log('Removed duplicate constants block');
  }
}

// Step 4: Remove unused variables
c = c.replace(`    let lastIndex = 0;${EOL}    let foundAny = false;${EOL}    let match: RegExpExecArray | null;`, '    let match: RegExpExecArray | null;');
c = c.replace(`    PRODUCT_SEGMENT_RE.lastIndex = 0;${EOL}    PRODUCT_NO_EQ_RE.lastIndex = 0;${EOL}`, `    PRODUCT_SEGMENT_RE.lastIndex = 0;${EOL}`);
c = c.replace(`      foundAny = true;${EOL}      lastIndex = PRODUCT_SEGMENT_RE.lastIndex;${EOL}`, '');
c = c.replace(`    if (!foundAny) {${EOL}      PRODUCT_NO_EQ_RE.lastIndex = 0;${EOL}      while ((match = PRODUCT_NO_EQ_RE.exec(line))) {${EOL}        foundAny = true;${EOL}        lastIndex = PRODUCT_NO_EQ_RE.lastIndex;${EOL}`, `    while ((match = PRODUCT_NO_EQ_RE.exec(line))) {${EOL}`);

fs.writeFileSync(path, c, 'utf8');
console.log('Done');

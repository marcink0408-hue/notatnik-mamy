const fs = require('fs');
const path = 'c:/Users/Dom/Desktop/notatnik/src/lib/ocr/receiptParser.ts';
let content = fs.readFileSync(path, 'utf8');

// Step 1: Add module-level constants after import block
const importBlock = 'import { applyStoreCorrections } from "./storeProfiles";\n\nconst SUMA_KEYWORDS = [';
const newBlock = 'import { applyStoreCorrections } from "./storeProfiles";\n\nconst PRODUCT_SEGMENT_RE =\n  /(?<name>[A-ZĄĆĘŁŃÓŚŹŻ][A-ZĄĆĘŁŃÓŚŹŻ0-9 ,.&\-()'’]+?)\\s+(?<qty>\\d+[.,]\\d+|\\d+)\\s*[×x\\*]\\s*(?<price>\\d+[.,]\\d{1,4})\\s*(?:zł|pln)?\\s*=\\s*(?<total>\\d+[.,]\\d{1,4})\\s*(?:zł|pln)?/gi;\n\nconst PRODUCT_NO_EQ_RE =\n  /(?<name>[A-ZĄĆĘŁŃÓŚŹŻ][A-ZĄĆĘŁŃÓŚŹŻ0-9 ,.&\-()'’]+?)\\s+(?<qty>\\d+[.,]\\d+|\\d+)\\s+(?:kg|szt|szt\\.\\s?)?\\s+(?<price>\\d+[.,]\\d{1,4})\\s+(?<total>\\d+[.,]\\d{1,4})/gi;\n\nconst ADRES_RE = /^ul\\.\\s|^al\\.\\s|^pl\\.\\s|\\d{2}-\\d{3}/;\nconst NIP_RE = /\\b\\d{2}[\\s\\-]?\\d{3}[\\s\\-]?\\d{2}[\\s\\-]?\\d{2}\\b|\\b\\d{10}\\b/;\nconst TECH_ID_RE = /\\b[A-F0-9]{20,}\\b/;\nconst VAT_CTX_RE = /(podatek|vat|sprzedaż|opodatkowan|ptu|sp\\.op\\.c)/i;\n\nconst SUMA_KEYWORDS = [';

content = content.replace(importBlock, newBlock);

// Step 2: Remove isNonProductOcr function
const isNonProductBlock = 'function isNonProductOcr(text: string): boolean {\n  const t = text.trim();\n  if (!t) return true;\n  if (ADRES_RE.test(t)) return true;\n  if (NIP_RE.test(t) && t.length < 40) return true;\n  if (TECH_ID_RE.test(t)) return true;\n  if (VAT_CTX_RE.test(t) && !PRODUCT_SEGMENT_RE.test(t) && !PRODUCT_NO_EQ_RE.test(t)) return true;\n  if (/^(razem|suma|do zapł|total|należn|nip|data|godzina|nr|numer|kasjer|kasa|fiskal|reszta|zwrot|bon|paragon|terminal|transakcja|kwota)/i.test(t.toLowerCase())) return true;\n  return false;\n}\n\n';
content = content.replace(isNonProductBlock, '');

// Step 3: Remove duplicate constants inside parseOcrSpaceOverlay
const dupBlock = '  const PRODUCT_SEGMENT_RE =\n  /(?<name>[A-ZĄĆĘŁŃÓŚŹŻ][A-ZĄĆĘŁŃÓŚŹŻ0-9 ,.&\-()'’]+?)\\s+(?<qty>\\d+[.,]\\d+|\\d+)\\s*[×x\\*]\\s*(?<price>\\d+[.,]\\d{1,4})\\s*(?:zł|pln)?\\s*=\\s*(?<total>\\d+[.,]\\d{1,4})\\s*(?:zł|pln)?/gi;\n\nconst PRODUCT_NO_EQ_RE =\n  /(?<name>[A-ZĄĆĘŁŃÓŚŹŻ][A-ZĄĆĘŁŃÓŚŹŻ0-9 ,.&\-()'’]+?)\\s+(?<qty>\\d+[.,]\\d+|\\d+)\\s+(?:kg|szt|szt\\.\\s?)?\\s+(?<price>\\d+[.,]\\d{1,4})\\s+(?<total>\\d+[.,]\\d{1,4})/gi;\n\nconst ADRES_RE = /^ul\\.\\s|^al\\.\\s|^pl\\.\\s|\\d{2}-\\d{3}/;\nconst NIP_RE = /\\b\\d{2}[\\s\\-]?\\d{3}[\\s\\-]?\\d{2}[\\s\\-]?\\d{2}\\b|\\b\\d{10}\\b/;\nconst TECH_ID_RE = /\\b[A-F0-9]{20,}\\b/;\nconst VAT_CTX_RE = /(podatek|vat|sprzedaż|opodatkowan|ptu|sp\\.op\\.c)/i;\n\n';
content = content.replace(dupBlock, '');

// Step 4: Remove unused variables
content = content.replace('    let lastIndex = 0;\n    let foundAny = false;\n    let match: RegExpExecArray | null;', '    let match: RegExpExecArray | null;');
content = content.replace('    PRODUCT_SEGMENT_RE.lastIndex = 0;\n    PRODUCT_NO_EQ_RE.lastIndex = 0;\n', '    PRODUCT_SEGMENT_RE.lastIndex = 0;\n');
content = content.replace('      foundAny = true;\n      lastIndex = PRODUCT_SEGMENT_RE.lastIndex;\n', '');
content = content.replace('    if (!foundAny) {\n      PRODUCT_NO_EQ_RE.lastIndex = 0;\n      while ((match = PRODUCT_NO_EQ_RE.exec(line))) {\n        foundAny = true;\n        lastIndex = PRODUCT_NO_EQ_RE.lastIndex;\n', '    while ((match = PRODUCT_NO_EQ_RE.exec(line))) {\n');

fs.writeFileSync(path, content, 'utf8');
console.log('Done');

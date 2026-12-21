// Notatnik Mamy – wspólny parser pojedynczej linii paragonu.
// Używany zarówno przez parser tekstowy (src/lib/parsers/receiptParser.ts),
// jak i parser Overlay OCR.space (src/lib/ocr/receiptParser.ts).
//
// Obsługiwane formaty (polskie formatowanie liczb, przecinek/kropka jako separator):
//   NAZWA qty * price = total     np. JAJA 20 * 1,42 = 28,40
//   NAZWA qty * price = total     np. FILET PODWÓJNY ŚW 1,485 * 22,99 = 34,14
//   NAZWA qty [jednostka] price total   np. PODUDZIE Z KURCZAKA 1,71 kg 9,50 16,25
//   NAZWA qty price total         np. BUŁKA TARTA 2 4,90 9,80
//   NAZWA total                   (tylko wartość, qty = 1, cena = wartość)
//
// Nie traktuje podsumowań VAT, sum paragonu ani metod płatności jako pozycji.

import { parseAmountPL } from "@/utils/format";

export interface ParsedReceiptLine {
  nazwa: string;
  ilość: number;
  jednostka: string | null; // np. "kg", "szt", "l", "ml" lub null
  cena: number;             // cena jednostkowa
  wartość: number;          // wartość pozycji
  pewność: "wysoka" | "średnia" | "niska";
  needsReview: boolean;
  surowyWiersz: string;
}

// Słownik jednostek rozpoznawanych z kontekstu linii.
const JEDNOSTKI_RE = /\b(kg|szt|sztuki|szt\.|sztuk|l|litr|litry|ml|mililitr|mililitry|szt)\b/i;

const SUMA_SKIP_RE =
  /^(razem|suma|do zapł|do zapłac|total|należn|podatek|vat|gotów|karta|blik|nip|data|godzina|nr|numer|kasjer|kasa|fiskal|reszta|zwrot|bon|paragon|terminal|transakcja|platn|sposób|sposob|gotówka|karta płatnicza|blik|przelew|reszta do|wydano|reszta|kwota|regon|krs|adres|ul\.?|ulica|al\.?|aleja|pl\.?|plac|os\.?|osiedle|kod pocztowy|sprzedaż opodatkowana|stawka vat|podatek vat|identyfikator|nr transakcji|nr terminala|nr kasy|nr wydruku)/i;

const TECHNICAL_LINE_RE =
  /(?:\\b\\d{2}-\\d{3}\\b|\\bNIP\\s*[:.]?\\s*\\d{8,}\\b|\\bREGON\\s*[:.]?\\s*\\d+|\\bterminal\\s*(?:nr|numer|id)?\\s*[:#-]?\\s*[A-Z0-9-]{4,}|\\b(?:transakcja|transaction|kod transakcji)\\s*[:#-]?\\s*[A-Z0-9-]{5,}|\\b(?:fiskalny|paragon fiskalny|nr dokumentu|numer dokumentu)\\s*[:#-]?\\s*[A-Z0-9/-]{4,})/i;

const HAS_LETTER_RE = /[a-ząćęłńóśźż]/i;

function cleanLine(line: string): string {
  return line
    .replace(/[\x00-\x1f]+/g, " ")
    .replace(/[|•·¶¦]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function isSkipLine(line: string): boolean {
  const low = line.toLowerCase();
  if (SUMA_SKIP_RE.test(low)) return true;
  if (TECHNICAL_LINE_RE.test(low)) return true;
  if (/^(?:ul\\.?|ulica|al\\.?|aleja|pl\\.?|plac|os\\.?|osiedle)\\s+/.test(low)) return true;
  // Linie wyłącznie cyfrowe / daty / godziny / NIP
  if (/^\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4}/.test(low)) return true;
  if (/^\d{1,2}:\d{2}/.test(low)) return true;
  if (/nip\s*[:]?\s*\d/i.test(low)) return true;
  return false;
}

function parsePolishNumber(token: string): number | null {
  if (token == null) return null;
  return parseAmountPL(token);
}

// Wyodrębnia wszystkie kwoty z linii w kolejności wystąpienia.
function kwotyWLinii(line: string): number[] {
  const out: number[] = [];
  const re = /(\d{1,3}(?:\s?\d{3})*(?:[.,]\d{1,4})?|\d+[.,]\d{1,4})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const v = parsePolishNumber(m[0]);
    if (v !== null && v > 0 && v < 10_000_000 && !out.includes(v)) out.push(v);
  }
  return out;
}

function znajdzJednostke(line: string): string | null {
  const m = line.match(JEDNOSTKI_RE);
  if (!m) return null;
  const u = m[0].toLowerCase();
  if (u === "kg") return "kg";
  if (u === "szt" || u === "szt." || u === "sztuki" || u === "sztuk") return "szt";
  if (u === "l" || u === "litr" || u === "litry") return "l";
  if (u === "ml" || u === "mililitr" || u === "mililitry") return "ml";
  return u;
}

function wyciagnijNazwe(
  line: string,
  firstNumberIndex: number
): { nazwa: string; rest: string } {
  const przed = line.slice(0, firstNumberIndex).trim();
  const po = line.slice(firstNumberIndex).trim();
  const nazwa = przed.replace(/[-:.,]\s*$/, "").trim();
  return { nazwa, rest: po };
}

function sprawdzZgodnosc(ilość: number, cena: number, wartość: number): boolean {
  const obliczona = ilość * cena;
  const tolerance = Math.max(0.01, Math.abs(wartość) * 0.05);
  return Math.abs(obliczona - wartość) <= tolerance;
}

/**
 * Parsuje jedną linię paragonu. Zwraca null jeśli linia nie jest pozycją produktową.
 */
export function parseReceiptLine(line: string): ParsedReceiptLine | null {
  const raw = cleanLine(line);
  if (!raw) return null;
  if (isSkipLine(raw)) return null;

  const low = raw.toLowerCase();

  // ---------- Format A: NAZWA qty * price = total ----------
  const reEq =
    /^(?<name>.+?)\s+(?<qty>\d+[.,]\d+|\d+)\s*[×x\*]\s*(?<price>\d+[.,]\d{1,4})\s*(?:zł|pln)?\s*=\s*(?<total>\d+[.,]\d{1,4})\s*(?:zł|pln)?\s*$/i;
  const mEq = raw.match(reEq);
  if (mEq && mEq.groups) {
    const nazwa = cleanLine(mEq.groups.name);
    if (!nazwa || nazwa.length < 2 || !HAS_LETTER_RE.test(nazwa)) return null;
    const ilość = parsePolishNumber(mEq.groups.qty) || 1;
    const cena = parsePolishNumber(mEq.groups.price) || 0;
    const wartość = parsePolishNumber(mEq.groups.total) || 0;
    if (ilość <= 0 || cena <= 0 || wartość <= 0) return null;
    const needsReview = !sprawdzZgodnosc(ilość, cena, wartość);
    return {
      nazwa,
      ilość,
      jednostka: null,
      cena,
      wartość,
      pewność: needsReview ? "niska" : "wysoka",
      needsReview,
      surowyWiersz: raw,
    };
  }

  // ---------- Format B/C: NAZWA [qty [jednostka] price total] lub NAZWA total ----------
  const kwoty = kwotyWLinii(raw);
  if (kwoty.length === 0) return null;

  // Pozycja z nazwą + 3 liczby: qty [jednostka] price total
  if (kwoty.length >= 3) {
    const firstQty = kwoty[0];
    const firstPrice = kwoty[1];
    const total = kwoty[kwoty.length - 1];
    const idxQty = raw.search(new RegExp(escapeRegex(String(firstQty).replace(/[.,]/g, "[.,]"))));
    let nazwa = "";
    let jednostka: string | null = null;
    let cena = firstPrice;

    if (idxQty > 0) {
      const { nazwa: n, rest } = wyciagnijNazwe(raw, idxQty);
      nazwa = n;
      const qtyStr = String(firstQty).replace(/[.,]/g, "[.,]");
      const poQtyRe = new RegExp(`^\\s*${qtyStr}\\s*(kg|szt|szt\\.|sztuki|sztuk|l|litr|litry|ml|mililitr|mililitry)?\\s+`);
      const mUnit = rest.match(poQtyRe);
      if (mUnit) {
        jednostka = znajdzJednostke(mUnit[0]) ?? null;
      }
      cena = firstPrice;
    } else {
      nazwa = cleanLine(raw);
    }

    if (!nazwa || nazwa.length < 2 || !HAS_LETTER_RE.test(nazwa)) return null;
    if (cena <= 0 || total <= 0) return null;
    const ilość = firstQty > 0 ? firstQty : 1;
    const needsReview = !sprawdzZgodnosc(ilość, cena, total);
    return {
      nazwa,
      ilość,
      jednostka,
      cena,
      wartość: total,
      pewność: needsReview ? "niska" : "średnia",
      needsReview,
      surowyWiersz: raw,
    };
  }

  // ---------- Format D: NAZWA total (tylko jedna kwota) ----------
  if (kwoty.length === 1) {
    const total = kwoty[0];
    const idx = raw.search(new RegExp(escapeRegex(String(total).replace(/[.,]/g, "[.,]"))));
    let nazwa = "";
    if (idx > 0) {
      nazwa = cleanLine(raw.slice(0, idx));
    } else {
      nazwa = cleanLine(raw.replace(String(total), "").trim());
    }
    if (!nazwa || nazwa.length < 2 || !HAS_LETTER_RE.test(nazwa)) return null;
    if (/razem|suma|do zapł|total|należn/i.test(nazwa.toLowerCase())) return null;
    if (total <= 0) return null;
    return {
      nazwa,
      ilość: 1,
      jednostka: null,
      cena: total,
      wartość: total,
      pewność: "średnia",
      needsReview: true,
      surowyWiersz: raw,
    };
  }

  return null;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}


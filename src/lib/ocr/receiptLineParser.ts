// Parser pozycji paragonu. Akceptuje wyłącznie wiersze z jednoznacznym równaniem
// ilość × cena jednostkowa = wartość; nie zgaduje danych z przypadkowych liczb.
import { parseAmountPL } from "@/utils/format";

export interface ParsedReceiptLine {
  nazwa: string;
  ilość: number;
  jednostka: string | null;
  cena: number;
  wartość: number;
  pewność: "wysoka" | "średnia" | "niska";
  needsReview: boolean;
  surowyWiersz: string;
}

const UNIT_RE = /\b(kg|szt\.?|sztuki|sztuk|l|litr|litry|ml|mililitr|mililitry)\b/i;
const SKIP_RE = /^(?:razem|suma(?:\s|$)|do\s*zapł|total|należn|podatek|vat|ptu|sp\.?\s*op|gotów|karta|blik|nip|data|godzina|nr(?:\s|\.)|numer|kasjer|kasa|fiskal|reszta|zwrot|bon|paragon|terminal|transakcja|płatn|platn|sposób|sposob|wydano|kwota|regon|krs|adres|ul\.?|ulica|al\.?|aleja|pl\.?|plac|os\.?|osiedle|kod\s+pocztowy|sprzedaż\s+opodatkowana|stawka\s+vat|identyfikator|\#?\d{3,})/i;
const TECHNICAL_RE = /(?:\b\d{2}-\d{3}\b|\bNIP\s*[:.]?\s*\d{8,}\b|\bREGON\s*[:.]?\s*\d+|\b(?:terminal|transakcja|transaction|kod transakcji)\s*(?:nr|numer|id)?\s*[:#-]?\s*[A-Z0-9-]{4,}|\b[A-F0-9]{12,}\b)/i;
const HAS_LETTER_RE = /[a-ząćęłńóśźż]/i;

function cleanLine(value: string): string {
  return value.replace(/[\x00-\x1f]+/g, " ").replace(/[|•·¶¦]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

function parseNumber(token: string): number | null {
  const value = parseAmountPL(token);
  return value != null && Number.isFinite(value) ? value : null;
}

function getUnit(line: string): string | null {
  const match = line.match(UNIT_RE);
  if (!match) return null;
  const unit = match[0].toLowerCase().replace(".", "");
  if (unit === "sztuki" || unit === "sztuk") return "szt";
  if (unit === "litr" || unit === "litry") return "l";
  if (unit === "mililitr" || unit === "mililitry") return "ml";
  return unit;
}

function cleanProductName(value: string): string {
  return cleanLine(value
    .replace(/\s+[A-Z]\s*$/i, "") // fiskalne oznaczenie stawki VAT, np. C/L
    .replace(UNIT_RE, " ")
    .replace(/\b(zł|pln|brutto|netto)\b/gi, " ")
    .replace(/[=*×x:;,.\/\\-]+/g, " ")
    .replace(/\s{2,}/g, " "));
}

function isProductName(name: string): boolean {
  return name.length >= 2 && HAS_LETTER_RE.test(name) &&
    !SKIP_RE.test(name) && !TECHNICAL_RE.test(name) &&
    !/\b(?:ptu|vat|suma|paragon|kierownik|karta|płatności|zaplacono)\b/i.test(name);
}

export function parseReceiptLine(line: string): ParsedReceiptLine | null {
  const raw = cleanLine(line);
  if (!raw || SKIP_RE.test(raw) || TECHNICAL_RE.test(raw)) return null;
  if (/^\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4}/.test(raw) || /^\d{1,2}:\d{2}/.test(raw)) return null;

  // Obsługiwany format fiskalny: NAZWA [ilość] × cena = wartość [oznaczenie VAT].
  // Kotwice początku i końca zapobiegają łączeniu sąsiednich pozycji oraz stopki.
  const match = raw.match(/^(.*?)\s+(\d+(?:[.,]\d+)?)\s*[×x*]\s*(\d+(?:[.,]\d{1,4})?)\s*=\s*(\d+(?:[.,]\d{1,4})?)(?:\s*(?:zł|pln))?(?:\s+[A-Z])?\s*$/i);
  if (!match) return null;

  const name = cleanProductName(match[1]);
  const qty = parseNumber(match[2]);
  const price = parseNumber(match[3]);
  const total = parseNumber(match[4]);
  if (!isProductName(name) || qty == null || price == null || total == null) return null;
  if (qty <= 0 || qty > 100_000 || price <= 0 || total <= 0 || price > 1_000_000 || total > 1_000_000) return null;

  const calculated = Math.round(qty * price * 100) / 100;
  const mismatch = Math.abs(calculated - total) > 0.03;
  return {
    nazwa: name,
    ilość: qty,
    jednostka: getUnit(raw),
    cena: price,
    wartość: Math.round(total * 100) / 100,
    pewność: mismatch ? "niska" : "wysoka",
    needsReview: mismatch,
    surowyWiersz: raw,
  };
}


export function parseReceiptItemsFromText(text: string): ParsedReceiptLine[] {
  const source = text.replace(/[\r\n]+/g, " ").replace(/\s{2,}/g, " ");
  const equation = /(\d+(?:[.,]\d+)?)\s*[×x*]\s*(\d+(?:[.,]\d{1,4})?)\s*=\s*(\d+(?:[.,]\d{1,4})?)\s*(?:zł|pln)?\s*(?:([CL])\b)?/gi;
  const results: ParsedReceiptLine[] = [];
  let previousEnd = 0;
  let match: RegExpExecArray | null;
  while ((match = equation.exec(source)) !== null) {
    let segment = source.slice(previousEnd, match.index);
    previousEnd = equation.lastIndex;
    if (results.length === 0) {
      const header = segment.toUpperCase().lastIndexOf("PARAGON FISKALNY");
      if (header >= 0) segment = segment.slice(header + "PARAGON FISKALNY".length);
    }
    segment = segment.replace(/^\s*[CL]\s+/i, "").trim();
    const name = cleanProductName(segment);
    const qty = parseNumber(match[1]);
    const price = parseNumber(match[2]);
    const total = parseNumber(match[3]);
    if (!isProductName(name) || qty == null || price == null || total == null) continue;
    if (qty <= 0 || qty > 100_000 || price <= 0 || total <= 0 || price > 1_000_000 || total > 1_000_000) continue;
    const mismatch = Math.abs(Math.round(qty * price * 100) / 100 - total) > 0.03;
    results.push({ nazwa: name, ilość: qty, jednostka: getUnit(segment), cena: price, wartość: Math.round(total * 100) / 100, pewność: mismatch ? "niska" : "wysoka", needsReview: mismatch, surowyWiersz: segment.trim() + " " + match[0].trim() });
  }
  return results;
}

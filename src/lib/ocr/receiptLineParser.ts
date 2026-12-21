// Wspólny parser pojedynczego wiersza paragonu.
// Zachowuje powtarzające się kwoty i pozwala, by nazwa produktu była przed
// albo za kolumnami liczbowymi OCR.space.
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
const SKIP_RE = /^(razem|suma(?:\s|$)|do\s*zapł|total|należn|podatek|vat|gotów|karta|blik|nip|data|godzina|nr(?:\s|\.)|numer|kasjer|kasa|fiskal|reszta|zwrot|bon|paragon|terminal|transakcja|płatn|platn|sposób|sposob|wydano|kwota|regon|krs|adres|ul\.?|ulica|al\.?|aleja|pl\.?|plac|os\.?|osiedle|kod\s+pocztowy|sprzedaż\s+opodatkowana|stawka\s+vat|identyfikator)/i;
const TECHNICAL_RE = /(?:\b\d{2}-\d{3}\b|\bNIP\s*[:.]?\s*\d{8,}\b|\bREGON\s*[:.]?\s*\d+|\bterminal\s*(?:nr|numer|id)?\s*[:#-]?\s*[A-Z0-9-]{4,}|\b(?:transakcja|transaction|kod transakcji)\s*[:#-]?\s*[A-Z0-9-]{5,})/i;
const NUMBER_RE = /\d+(?:[.,]\d{1,4})?/g;
const HAS_LETTER_RE = /[a-ząćęłńóśźż]/i;

type NumberToken = { raw: string; value: number; index: number };

function cleanLine(value: string): string {
  return value.replace(/[\x00-\x1f]+/g, " ").replace(/[|•·¶¦]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

function parseNumber(token: string): number | null {
  const value = parseAmountPL(token);
  return value != null && Number.isFinite(value) ? value : null;
}

function getNumberTokens(line: string): NumberToken[] {
  const result: NumberToken[] = [];
  const re = new RegExp(NUMBER_RE.source, "g");
  let match: RegExpExecArray | null;
  while ((match = re.exec(line))) {
    const value = parseNumber(match[0]);
    if (value != null && value >= 0 && value < 10_000_000) {
      result.push({ raw: match[0], value, index: match.index });
    }
  }
  return result;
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

function extractName(line: string, tokens: NumberToken[]): string {
  let name = line;
  for (const token of [...tokens].reverse()) {
    name = name.slice(0, token.index) + " " + name.slice(token.index + token.raw.length);
  }
  return cleanLine(
    name
      .replace(UNIT_RE, " ")
      .replace(/\b(zł|pln|brutto|netto)\b/gi, " ")
      .replace(/[=*×x:;,.\/\\-]+/g, " ")
      .replace(/\s{2,}/g, " ")
  );
}

function isProductName(name: string): boolean {
  return name.length >= 2 && HAS_LETTER_RE.test(name) && !SKIP_RE.test(name) && !TECHNICAL_RE.test(name);
}

export function parseReceiptLine(line: string): ParsedReceiptLine | null {
  const raw = cleanLine(line);
  if (!raw || SKIP_RE.test(raw) || TECHNICAL_RE.test(raw)) return null;
  if (/^\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4}/.test(raw) || /^\d{1,2}:\d{2}/.test(raw)) return null;

  // Format jawny: NAZWA ilość × cena = wartość.
  const explicit = raw.match(/^(.*?)\s+(\d+(?:[.,]\d+)?)\s*[×x*]\s*(\d+[.,]\d{1,4})\s*(?:zł|pln)?\s*=\s*(\d+[.,]\d{1,4})\s*(?:zł|pln)?$/i);
  if (explicit) {
    const qty = parseNumber(explicit[2]) ?? 1;
    const price = parseNumber(explicit[3]) ?? 0;
    const total = parseNumber(explicit[4]) ?? 0;
    const name = cleanLine(explicit[1]);
    if (!isProductName(name) || qty <= 0 || price <= 0 || total <= 0) return null;
    const mismatch = Math.abs(qty * price - total) > Math.max(0.02, total * 0.03);
    return {
      nazwa: name, ilość: qty, jednostka: getUnit(raw), cena: price, wartość: total,
      pewność: mismatch ? "niska" : "wysoka", needsReview: mismatch, surowyWiersz: raw,
    };
  }

  const tokens = getNumberTokens(raw);
  if (tokens.length === 0) return null;
  const name = extractName(raw, tokens);
  if (!isProductName(name)) return null;

  let qty = 1;
  let price = 0;
  let total = 0;
  let pewność: ParsedReceiptLine["pewność"] = "niska";
  let needsReview = true;

  if (tokens.length >= 3) {
    // Typowy układ paragonu: ilość, cena jednostkowa, wartość pozycji.
    qty = tokens[0].value;
    price = tokens[1].value;
    total = tokens[2].value;
    if (qty <= 0 || qty > 100_000 || price <= 0 || total <= 0) return null;
    const mismatch = Math.abs(qty * price - total) > Math.max(0.02, total * 0.03);
    pewność = mismatch ? "niska" : "wysoka";
    needsReview = mismatch;
  } else if (tokens.length === 2) {
    const first = tokens[0].value;
    const second = tokens[1].value;
    if (first > 1 && first <= 100_000 && Number.isInteger(first)) {
      qty = first;
      total = second;
      price = total / qty;
    } else {
      qty = 1;
      price = second;
      total = second;
    }
    pewność = "średnia";
    needsReview = true;
  } else {
    total = tokens[0].value;
    price = total;
    qty = 1;
  }

  if (price <= 0 || total <= 0 || qty <= 0) return null;
  return {
    nazwa: name,
    ilość: qty,
    jednostka: getUnit(raw),
    cena: Math.round(price * 10000) / 10000,
    wartość: Math.round(total * 100) / 100,
    pewność,
    needsReview,
    surowyWiersz: raw,
  };
}

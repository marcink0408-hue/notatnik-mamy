// Notatnik Mamy – zaawansowany parser paragonów sklepowych (receiptParser.ts).
// Rozpoznaje strukturę paragonu: sprzedawcę, NIP, datę, sumę, pozycje, płatność.
// Każde pole i pozycja posiada osobny wskaźnik pewności (wysoka / średnia / niska).
// Nie wymyśla danych – zachowuje rozpoznany tekst i oznacza pozycje do sprawdzenia.

import type { DocumentType } from "@/lib/types";
import { ParserResult, ParsedField, pole, Pewność } from "./base";
import {
  parseDateToISO,
  parseTime,
  parseAmountPL,
  findAmountsPL,
} from "@/utils/format";

export interface ReceiptItemParsed {
  nazwa: string;
  ilość: number;
  jednostka: string | null; // np. "kg", "szt", "l", "ml"
  cena: number;
  wartość: number;
  kategoria: string;
  pewność: Pewność;
  surowyWiersz: string;
  needsReview: boolean;
}

export interface ReceiptOcrParsed {
  sklep: ParsedField<string>;
  nip: ParsedField<string>;
  adres?: ParsedField<string>;
  numerDokumentu: ParsedField<string>;
  data: ParsedField<string>;
  godzina?: ParsedField<string>;
  suma: ParsedField<number>;
  waluta: ParsedField<string>;
  metodaPłatności: ParsedField<string>;
  items: ReceiptItemParsed[];
  surowyTekst: string;
  checks: Array<{ ok: boolean; message: string }>;
  wymagająUwagi: string[];
  pewnośćOgólna: Pewność;
}

// ---------- Pomocnicze ----------

function cleanOcrLine(line: string): string {
  return line
    .replace(/[\x00-\x1f]+/g, " ")
    .replace(/[|•·¶¦]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function normDigits(s: string): string {
  return s.replace(/[\s\-/\\]/g, "");
}

function toDate(token: string | null | undefined): string | null {
  if (token == null) return null;
  return parseDateToISO(token);
}

// ---------- Wykrywanie kwoty końcowej (priorytet: DO ZAPŁATY > SUMA PLN > RAZEM > SUMA) ----------

const SUMA_KEYWORDS = [
  /do\s*zapł/i,
  /do\s*zapłac/i,
  /razem/i,
  /suma\s*pln/i,
  /suma/i,
  /total/i,
  /należn/i,
];

function isSumaLine(line: string): boolean {
  const low = line.toLowerCase();
  return SUMA_KEYWORDS.some((re) => re.test(low));
}

function extractSumaAmount(line: string): number | null {
  const amounts = findAmountsPL(line);
  if (amounts.length === 0) return null;
  return amounts[amounts.length - 1];
}

// ---------- Wykrywanie daty ----------

function extractDate(lines: string[]): { value: string | null; pewność: Pewność; line?: string } {
  // Szukaj daty w linii z oznaczeniem "data" (data transakcji, nie systemowa)
  for (const line of lines) {
    const low = line.toLowerCase();
    if (/data\s*(transakcji|zakupu|wydania)?/i.test(low) || /data\s*[:]/i.test(low)) {
      const m = line.match(/(\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})/);
      if (m) {
        const iso = toDate(m[1]);
        if (iso) return { value: iso, pewność: "wysoka", line };
      }
    }
  }
  // Fallback: pierwsza znaleziona data w tekście
  for (const line of lines) {
    const m = line.match(/(\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})/);
    if (m) {
      const iso = toDate(m[1]);
      if (iso) return { value: iso, pewność: "średnia", line };
    }
  }
  return { value: "", pewność: "niska" };
}

// ---------- Wykrywanie godziny ----------

function extractTime(lines: string[]): { value: string | null; pewność: Pewność } {
  for (const line of lines) {
    const m = line.match(/(\d{1,2}:\d{2})/);
    if (m) {
      return { value: parseTime(m[1]) ?? null, pewność: "wysoka" };
    }
  }
  return { value: "", pewność: "niska" };
}

// ---------- Wykrywanie NIP ----------

function extractNip(text: string): { value: string | null; pewność: Pewność } {
  const patterns = [
    /nip\s*[:]?\s*(\d{2}[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}|\d{10})/i,
    /\b(\d{3}[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2})\b/,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const norm = normDigits(m[m.length - 1]);
      if (norm.length === 10) {
        return { value: norm, pewność: "wysoka" };
      }
      if (norm.length > 0) {
        return { value: norm, pewność: "średnia" };
      }
    }
  }
  return { value: "", pewność: "niska" };
}

// ---------- Wykrywanie sprzedawcy (tylko górna część paragonu) ----------

const SKLEP_EXCLUDE_RE = /nip|data|suma|razem|zapł|total|kwota|numer|nr\s|godzina|kasjer|kasa\s|ul\.|al\.|pl\.|^\d{2}-\d{3}|telefon|tel\.|www\.|http|regon|księgowo|bank|rachunek|nr konta|bankomat/i;

function extractSklep(lines: string[]): { value: string | null; pewność: Pewność } {
  for (let i = 0; i < Math.min(4, lines.length); i++) {
    const line = cleanOcrLine(lines[i]);
    if (!line) continue;
    const low = line.toLowerCase();
    if (SKLEP_EXCLUDE_RE.test(low)) continue;
    if (line.length >= 2 && line.length <= 60 && /[a-ząćęłńóśźż]/i.test(line) && !/^\d+$/.test(line)) {
      const cleaned = line.split(/,\s*ul\.|,\s*al\.|,\s*pl\./i)[0].trim();
      if (cleaned.length >= 2) {
        return { value: cleaned, pewność: "wysoka" };
      }
    }
  }
  return { value: "", pewność: "niska" };
}

// ---------- Wykrywanie numeru dokumentu ----------

function extractNumerDokumentu(text: string, lines: string[]): { value: string | null; pewność: Pewność } {
  const patterns = [
    /nr\s*(dokumentu|paragonu|faktury|rachunku)?\s*[:.#\-]?\s*([A-Z0-9]{3,}[A-Z0-9\-\/]*)/i,
    /numer\s*dokumentu\s*[:.#\-]?\s*([A-Z0-9]{3,}[A-Z0-9\-\/]*)/i,
    /paragon\s*[:.#\-]?\s*([A-Z0-9]{3,}[A-Z0-9\-\/]*)/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const val = m[m.length - 1].trim();
      if (!/kasa|kasjer|fiskal/i.test(val)) {
        return { value: val, pewność: "wysoka" };
      }
    }
  }
  return { value: "", pewność: "niska" };
}

// ---------- Wykrywanie metody płatności ----------

function extractPłatność(lines: string[]): { value: string | null; pewność: Pewność } {
  for (const line of lines) {
    const low = line.toLowerCase();
    if (/płatn/i.test(low)) {
      if (/karta/i.test(low)) return { value: "karta płatnicza", pewność: "wysoka" };
      if (/gotów/i.test(low)) return { value: "gotówka", pewność: "wysoka" };
      if (/blik/i.test(low)) return { value: "BLIK", pewność: "wysoka" };
      if (/przelew/i.test(low)) return { value: "przelew", pewność: "wysoka" };
      return { value: cleanOcrLine(line), pewność: "średnia" };
    }
  }
  return { value: "", pewność: "niska" };
}

// ---------- Parsowanie pozycji paragonu z segmentacją ----------

// Wzorzec pozycji: NAZWA qty * price = total
const PRODUCT_SEGMENT_RE =
  /(?<name>[A-ZĄĆĘŁŃÓŚŹŻ][A-ZĄĆĘŁŃÓŚŹŻ0-9 ,.&\-()'’]+?)\s+(?<qty>\d+[.,]\d+|\d+)\s*[×x\*]\s*(?<price>\d+[.,]\d{1,4})\s*(?:zł|pln)?\s*=\s*(?<total>\d+[.,]\d{1,4})\s*(?:zł|pln)?/gi;

// Wzorzec pozycji bez znaku "=" (np. "NAZWA qty cena total")
const PRODUCT_NO_EQ_RE =
  /(?<name>[A-ZĄĆĘŁŃÓŚŹŻ][A-ZĄĆĘŁŃÓŚŹŻ0-9 ,.&\-()'’]+?)\s+(?<qty>\d+[.,]\d+|\d+)\s+(?:kg|szt|szt\.\s?)?\s+(?<price>\d+[.,]\d{1,4})\s+(?<total>\d+[.,]\d{1,4})/gi;

// Adres: zaczyna się od ul./al./pl. lub zawiera kod pocztowy
const ADRES_RE = /^ul\.\s|^al\.\s|^pl\.\s|\d{2}-\d{3}/;

// NIP: 10 cyfr
const NIP_RE = /\b\d{2}[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}\b|\b\d{10}\b/;

// Identyfikator techniczny: długi ciąg hex alfanumeryczny
const TECH_ID_RE = /\b[A-F0-9]{20,}\b/;

// Informacje podatkowe / fiskalne
const VAT_CTX_RE = /(podatek|vat|sprzedaż|opodatkowan|ptu|sp\.op\.c)/i;

function cleanOcrLine2(line: string): string {
  return line
    .replace(/[\x00-\x1f]+/g, " ")
    .replace(/[|•·¶¦]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function isNonProduct2(text: string): boolean {
  const t = text.trim();
  if (!t) return true;
  if (ADRES_RE.test(t)) return true;
  if (NIP_RE.test(t) && t.length < 40) return true;
  if (TECH_ID_RE.test(t)) return true;
  if (VAT_CTX_RE.test(t) && !PRODUCT_SEGMENT_RE.test(t) && !PRODUCT_NO_EQ_RE.test(t)) return true;
  if (/^(razem|suma|do zapł|total|należn|nip|data|godzina|nr|numer|kasjer|kasa|fiskal|reszta|zwrot|bon|paragon|terminal|transakcja|kwota)/i.test(t.toLowerCase())) return true;
  return false;
}

function segmentTextIntoProducts(lines: string[]): { items: ReceiptItemParsed[]; remaining: string[] } {
  const items: ReceiptItemParsed[] = [];
  const remaining: string[] = [];

  for (const rawLine of lines) {
    const line = cleanOcrLine2(rawLine);
    if (!line) continue;

    let match: RegExpExecArray | null;

    PRODUCT_SEGMENT_RE.lastIndex = 0;

    while ((match = PRODUCT_SEGMENT_RE.exec(line))) {
      const przed = line.slice(0, match.index).trim();
      if (przed && !isNonProduct2(przed)) {
        remaining.push(przed);
      }

      const nazwa = cleanOcrLine2(match.groups!.name);
      if (!nazwa || nazwa.length < 2 || !/[a-ząćęłńóśźż]/i.test(nazwa)) continue;
      const ilość = parsePolishNumber(match.groups!.qty) || 1;
      const cena = parsePolishNumber(match.groups!.price) || 0;
      const wartość = parsePolishNumber(match.groups!.total) || 0;
      if (ilość <= 0 || cena <= 0 || wartość <= 0) continue;
      const needsReview = !sprawdzZgodnosc(ilość, cena, wartość);
      items.push({
        nazwa,
        ilość,
        jednostka: null,
        cena,
        wartość,
        kategoria: "inne",
        pewność: needsReview ? "niska" : "wysoka",
        needsReview,
        surowyWiersz: match[0],
      });
    }

    if (PRODUCT_SEGMENT_RE.lastIndex > 0) {
      const po = line.slice(PRODUCT_SEGMENT_RE.lastIndex).trim();
      if (po && !isNonProduct2(po)) {
        remaining.push(po);
      }
      continue;
    }

    PRODUCT_NO_EQ_RE.lastIndex = 0;
    while ((match = PRODUCT_NO_EQ_RE.exec(line))) {
      const nazwa = cleanOcrLine2(match.groups!.name);
      if (!nazwa || nazwa.length < 2 || !/[a-ząćęłńóśźż]/i.test(nazwa)) continue;
      const ilość = parsePolishNumber(match.groups!.qty) || 1;
      const cena = parsePolishNumber(match.groups!.price) || 0;
      const wartość = parsePolishNumber(match.groups!.total) || 0;
      if (ilość <= 0 || cena <= 0 || wartość <= 0) continue;
      const needsReview = !sprawdzZgodnosc(ilość, cena, wartość);
      items.push({
        nazwa,
        ilość,
        jednostka: null,
        cena,
        wartość,
        kategoria: "inne",
        pewność: needsReview ? "niska" : "średnia",
        needsReview,
        surowyWiersz: match[0],
      });
    }

    if (PRODUCT_NO_EQ_RE.lastIndex > 0) {
      const po = line.slice(PRODUCT_NO_EQ_RE.lastIndex).trim();
      if (po && !isNonProduct2(po)) {
        remaining.push(po);
      }
      continue;
    }

    remaining.push(line);
  }

  return { items, remaining };
}

function parseItems(lines: string[]): ReceiptItemParsed[] {
  const { items } = segmentTextIntoProducts(lines);
  return items;
}

// ---------- Kontrola sum ----------

function sumaPozycji(items: ReceiptItemParsed[]): number {
  return items.reduce((a, it) => a + it.wartość, 0);
}

function sprawdźSumę(items: ReceiptItemParsed[], sumaParagonu: number | null): Array<{ ok: boolean; message: string }> {
  const checks: Array<{ ok: boolean; message: string }> = [];
  const sumaPozycjiWartość = sumaPozycji(items);

  if (!items.length) {
    checks.push({ ok: false, message: "Nie wykryto pozycji paragonu – wpisz je ręcznie przed zapisaniem." });
    return checks;
  }

  if (sumaParagonu == null) {
    checks.push({ ok: false, message: "Nie rozpoznano sumy końcowej paragonu." });
    return checks;
  }

  const diff = Math.abs(sumaPozycjiWartość - sumaParagonu);
  const tolerance = Math.max(0.02, sumaParagonu * 0.02);

  if (diff > tolerance) {
    checks.push({
      ok: false,
      message: `Suma pozycji (${sumaPozycjiWartość.toFixed(2)} zł) różni się od sumy paragonu (${sumaParagonu.toFixed(2)} zł) – sprawdź rozpoznane produkty.`,
    });
  } else {
    checks.push({ ok: true, message: `Suma pozycji zgadza się z sumą końcową (${sumaParagonu.toFixed(2)} zł).` });
  }

  return checks;
}

// ---------- Główna funkcja parsowania ----------

export function parseReceiptDocumentAdvanced(text: string): ReceiptOcrParsed {
  const rawText = text || "";
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => cleanOcrLine(l))
    .filter((l) => l.length > 0);

  // Sprzedawca
  const sklep = extractSklep(lines);

  // Adres
  const adres: ParsedField<string> | undefined = undefined;

  // NIP
  const nip = extractNip(rawText);

  // Numer dokumentu
  const numerDokumentu = extractNumerDokumentu(rawText, lines);

  // Data
  const data = extractDate(lines);

  // Godzina
  const godzina = extractTime(lines);

  // Pozycje (muszą być przed sumą, bo suma może z nich wynikać jako fallback)
  const items = parseItems(lines);

  // Suma końcowa (priorytet: SUMA PLN > DO ZAPŁATY > RAZEM > SUMA > total/należn)
  // Nigdy nie bierz pierwszej/ostatniej przypadkowej liczby z całego tekstu.
  let suma: ParsedField<number> = { value: 0, pewność: "niska" };

  // 1. Szukaj wyraźnie oznaczonej linii sumy
  for (let i = lines.length - 1; i >= 0; i--) {
    if (isSumaLine(lines[i])) {
      const amt = extractSumaAmount(lines[i]);
      if (amt != null) {
        suma = { value: amt, pewność: "wysoka" };
        break;
      }
    }
  }

  // 2. Jeśli nie znaleziono, spróbuj znaleźć "SUMA PLN" w surowym tekście
  if (!suma.value) {
    const sumaPlnMatch = rawText.match(/suma\s*pln[^\d]*(\d+[.,]\d{1,4})/i);
    if (sumaPlnMatch) {
      const amt = parseAmountPL(sumaPlnMatch[1]);
      if (amt != null) {
        suma = { value: amt, pewność: "wysoka" };
      }
    }
  }

  // 3. Fallback: jeśli są pozycje, zsumuj je (nie wymyślaj z przypadkowej liczby)
  if (!suma.value && items.length > 0) {
    const s = items.reduce((a, it) => a + it.wartość, 0);
    if (s > 0) {
      suma = { value: s, pewność: "średnia" };
    }
  }

  // Waluta
  const waluta = pole("PLN", false);

  // Płatność
  const płatność = extractPłatność(lines);

  // Kontrola sum
  const checks = sprawdźSumę(items, suma.value ?? null);

  // Wymagają uwagi
  const wymagająUwagi: string[] = [];
  if (!sklep.value) wymagająUwagi.push("sprzedawcę (sklep)");
  if (!nip.value) wymagająUwagi.push("NIP");
  if (!data.value) wymagająUwagi.push("datę");
  if (!suma.value) wymagająUwagi.push("sumę końcową");
  if (!items.length) wymagająUwagi.push("pozycje paragonu");
  if (!płatność.value) wymagająUwagi.push("metodę płatności");

  for (const it of items) {
    if (it.needsReview) {
      wymagająUwagi.push(`pozycję "${it.nazwa}"`);
    }
  }

  const diffCheck = checks.find((c) => !c.ok && c.message.includes("różni się"));
  if (diffCheck) {
    wymagająUwagi.push("sumę (niezgodność z pozycjami)");
  }

  // Pewność ogólna
  const polaWysoka = [sklep, nip, data, suma].filter((p) => p.value != null && p.pewność === "wysoka").length;
  const polaZnaleziono = [sklep, nip, data, suma].filter((p) => p.value != null).length;
  let pewnośćOgólna: Pewność = "niska";
  if (polaWysoka >= 4 && items.length > 0) pewnośćOgólna = "wysoka";
  else if (polaZnaleziono >= 3) pewnośćOgólna = "średnia";
  else if (polaZnaleziono >= 1) pewnośćOgólna = "średnia";

  return {
    sklep,
    nip,
    adres,
    numerDokumentu,
    data,
    godzina,
    suma,
    waluta,
    metodaPłatności: płatność,
    items,
    surowyTekst: rawText,
    checks,
    wymagająUwagi: [...new Set(wymagająUwagi)],
    pewnośćOgólna,
  };
}

// ---------- Konwersja do starego formatu ParserResult (do zachowania kompatybilności) ----------

export function parseReceiptDocumentToParserResult(text: string): ParserResult {
  const parsed = parseReceiptDocumentAdvanced(text);
  const pola: Record<string, ParsedField> = {};
  const wymagająUwagi: string[] = [];

  pola.sklep = parsed.sklep;
  if (!parsed.sklep.value) wymagająUwagi.push("sprzedawca");

  pola.nip = parsed.nip;

  pola.numerDokumentu = parsed.numerDokumentu;

  pola.data = parsed.data;
  if (!parsed.data.value) wymagająUwagi.push("data");

  pola.suma = parsed.suma;
  if (!parsed.suma.value) wymagająUwagi.push("suma");

  pola.items = {
    value: parsed.items.map((it) => ({
      nazwa: it.nazwa,
      ilość: it.ilość,
      cena: it.cena,
      wartość: it.wartość,
      kategoria: it.kategoria,
      pewność: it.pewność,
    })),
    pewność: parsed.items.length ? "wysoka" : "niska",
  };
  if (!parsed.items.length) wymagająUwagi.push("pozycje");

  pola.płatność = parsed.metodaPłatności;

  return {
    typ: "Paragon sklepowy" as DocumentType,
    pola,
    wymagająUwagi: [...new Set([...wymagająUwagi, ...parsed.wymagająUwagi])],
    surowyTekst: parsed.surowyTekst,
  };
}

// ---------- Parsowanie pozycji paragonu (format: NAZWA qty * price = total) ----------

const SKIP_LINE_RE = /^(razem|suma|do zapł|do zapłac|total|należn|podatek|vat|gotów|karta|blik|nip|data|godzina|nr|numer|kasjer|kasa|fiskal|reszta|zwrot|bon|paragon|terminal|transakcja|platn|sposób|sposob|gotówka|karta płatnicza|blik|przelew|reszta do|wydano|kwota|ptu|sp\.op\.c)/i;

const PRODUCT_EXCLUDE_RE = /\b(vat|ptu|podatek|razem|suma|do zapł|total|należn|nip|data|godzina|nr |numer|kasjer|kasa |fiskal|reszta|zwrot|bon |paragon|terminal|transakcja|platn|sposób|sposob|gotówka|karta |blik|przelew|kwota)\b/i;

function isProductLine(line: string): boolean {
  const low = line.toLowerCase().trim();
  if (!low) return false;
  if (SKIP_LINE_RE.test(low)) return false;
  if (PRODUCT_EXCLUDE_RE.test(low)) return false;
  if (/^\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4}/.test(low)) return false;
  if (/^\d{1,2}:\d{2}/.test(low)) return false;
  if (/nip\s*[:]?\s*\d/i.test(low)) return false;
  return /[a-ząćęłńóśźż]/i.test(low);
}

function parsePolishNumber(token: string): number | null {
  return parseAmountPL(token);
}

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
  const m = line.match(/\b(kg|szt|sztuki|szt\.|sztuk|l|litr|litry|ml|mililitr|mililitry|szt)\b/i);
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

export function parseReceiptLine(line: string): ReceiptItemParsed | null {
  const raw = cleanOcrLine(line);
  if (!raw) return null;
  if (!isProductLine(raw)) return null;

  const low = raw.toLowerCase();

  const reEq =
    /^(?<name>.+?)\s+(?<qty>\d+[.,]\d+|\d+)\s*[×x\*]\s*(?<price>\d+[.,]\d{1,4})\s*(?:zł|pln)?\s*=\s*(?<total>\d+[.,]\d{1,4})\s*(?:zł|pln)?\s*$/i;
  const mEq = raw.match(reEq);
  if (mEq && mEq.groups) {
    const nazwa = cleanOcrLine(mEq.groups.name);
    if (!nazwa || nazwa.length < 2 || !/[a-ząćęłńóśźż]/i.test(nazwa)) return null;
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

  const kwoty = kwotyWLinii(raw);
  if (kwoty.length === 0) return null;

  if (kwoty.length >= 3) {
    const firstQty = kwoty[0];
    const firstPrice = kwoty[1];
    // Szukaj total takiego, że qty × cena ≈ total (uniknij błędu, gdy OCR dorzuci stawkę VAT na końcu linii)
    const expected = firstQty * firstPrice;
    let total = kwoty[kwoty.length - 1];
    if (kwoty.length > 3) {
      let bestTotal = null;
      let bestDiff = Infinity;
      for (let i = 2; i < kwoty.length; i++) {
        const diff = Math.abs(kwoty[i] - expected);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestTotal = kwoty[i];
        }
      }
      if (bestTotal !== null && bestDiff <= Math.max(0.01, Math.abs(expected) * 0.05)) {
        total = bestTotal;
      }
    }
    const qtyToken = String(firstQty).replace(/[.,]/g, "[.,]");
    const idxQty = raw.search(new RegExp(escapeRegex(qtyToken)));
    let nazwa = "";
    let jednostka: string | null = null;
    let cena = firstPrice;

    if (idxQty > 0) {
      const { nazwa: n, rest } = wyciagnijNazwe(raw, idxQty);
      nazwa = n;
      const poQtyRe = new RegExp(`^\\s*${qtyToken}\\s*(kg|szt|szt\\.|sztuki|sztuk|l|litr|litry|ml|mililitr|mililitry)?\\s+`);
      const mUnit = rest.match(poQtyRe);
      if (mUnit) {
        jednostka = znajdzJednostke(mUnit[0]) ?? null;
      }
      cena = firstPrice;
    } else {
      nazwa = cleanOcrLine(raw);
    }

    if (!nazwa || nazwa.length < 2 || !/[a-ząćęłńóśźż]/i.test(nazwa)) return null;
    if (cena <= 0 || total <= 0) return null;
    const ilość = firstQty > 0 ? firstQty : 1;
    const needsReview = !sprawdzZgodnosc(ilość, cena, total);
    return {
      nazwa,
      kategoria: "inne",
      ilość,
      jednostka,
      cena,
      wartość: total,
      pewność: needsReview ? "niska" : "średnia",
      needsReview,
      surowyWiersz: raw,
    };
  }

  if (kwoty.length === 1) {
    const total = kwoty[0];
    const totalToken = String(total).replace(/[.,]/g, "[.,]");
    const idx = raw.search(new RegExp(escapeRegex(totalToken)));
    let nazwa = "";
    if (idx > 0) {
      nazwa = cleanOcrLine(raw.slice(0, idx));
    } else {
      nazwa = cleanOcrLine(raw.replace(String(total), "").trim());
    }
    if (!nazwa || nazwa.length < 2 || !/[a-ząćęłńóśźż]/i.test(nazwa)) return null;
    if (/razem|suma|do zapł|total|należn/i.test(nazwa.toLowerCase())) return null;
    if (total <= 0) return null;
    return {
      nazwa,
      kategoria: "inne",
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

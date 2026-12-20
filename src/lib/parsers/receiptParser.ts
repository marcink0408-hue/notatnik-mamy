// Notatnik Mamy – zaawansowany parser paragonów sklepowych (receiptParser.ts).
// Rozpoznaje strukturę paragonu: sprzedawcę, NIP, datę, sumę, pozycje, płatność.
// Każde pole i pozycja posiada osobny wskaźnik pewności (wysoka / średnia / niska).
// Nie wymyśla danych – zachowuje rozpoznany tekst i oznacza pozycje do sprawdzenia.

import type { DocumentType } from "../../types";
import { ParserResult, ParsedField, pole, Pewność } from "./base";
import {
  parseAmountPL,
  parseDateToISO,
  parseTime,
  findDatesISO,
  findAmountsPL,
} from "@/utils/format";

export interface ReceiptItemParsed {
  nazwa: string;
  ilość: number;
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

function toAmount(token: string | null | undefined): number | null {
  if (token == null) return null;
  return parseAmountPL(token);
}

function toDate(token: string | null | undefined): string | null {
  if (token == null) return null;
  return parseDateToISO(token);
}

function pewnośćZTekstu(znaleziono: boolean, puste: boolean): Pewność {
  if (puste) return "niska";
  return znaleziono ? "wysoka" : "średnia";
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
  return { value: null, pewność: "niska" };
}

// ---------- Wykrywanie godziny ----------

function extractTime(lines: string[]): { value: string | null; pewność: Pewność } {
  for (const line of lines) {
    const m = line.match(/(\d{1,2}:\d{2})/);
    if (m) {
      return { value: parseTime(m[1]) ?? null, pewność: "wysoka" };
    }
  }
  return { value: null, pewność: "niska" };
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
  return { value: null, pewność: "niska" };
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
  return { value: null, pewność: "niska" };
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
  return { value: null, pewność: "niska" };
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
  return { value: null, pewność: "niska" };
}

// ---------- Parsowanie pozycji paragonu ----------

// Formaty:
// NAZWA 1,485 * 22,99 = 34,14
// NAZWA 2 x 4,90 9,80
// NAZWA 1,71 kg 9,50 16,25
// NAZWA 16,25 (tylko wartość)

const ITEM_RE_WITH_EQ =
  /^(?<name>.+?)\s+(?<qty>\d+[.,]\d+|\d+)\s*[×x\*]\s*(?<price>\d+[.,]\d{1,4})\s*(?:zł|pln)?\s*=\s*(?<total>\d+[.,]\d{1,4})\s*(?:zł|pln)?\s*$/i;

const ITEM_RE_WITHOUT_EQ =
  /^(?<name>.+?)\s+(?<qty>\d+[.,]\d+|\d+)\s*(?:kg|szt|sztuki|l|ml|szt\.)?\s*(?<price>\d+[.,]\d{1,4})\s*(?:zł|pln)?\s+(?<total>\d+[.,]\d{1,4})\s*(?:zł|pln)?\s*$/i;

const ITEM_RE_TOTAL_ONLY =
  /^(?<name>.+?)\s+(?<total>\d+[.,]\d{1,4})\s*(?:zł|pln)?\s*$/i;

const SKIP_LINE_RE =
  /^(razem|suma|do zapł|do zapłac|total|należn|podatek|vat|gotów|karta|blik|nip|data|godzina|nr|numer|kasjer|kasa|fiskal|reszta|ka\s*\(\s*\)|zwrot|bon|paragon|terminal|transakcja|platn|sposób|sposob|gotówka|karta płatnicza|blik|przelew|reszta do|wydano|reszta)/i;

function parseItems(lines: string[]): ReceiptItemParsed[] {
  const items: ReceiptItemParsed[] = [];

  // Nazwa produktu musi zawierać co najmniej jedną literę (nie może być samymi cyframi/symbolami)
  const HAS_LETTER_RE = /[a-ząćęłńóśźż]/i;

  for (const rawLine of lines) {
    const line = cleanOcrLine(rawLine);
    if (!line) continue;
    const low = line.toLowerCase();
    if (SKIP_LINE_RE.test(low)) continue;

    // Próbuj format z "="
    let m = line.match(ITEM_RE_WITH_EQ);
    if (m && m.groups) {
      const name = cleanOcrLine(m.groups.name);
      if (!name || name.length < 2 || !HAS_LETTER_RE.test(name)) continue;
      const qty = toAmount(m.groups.qty) || 1;
      const price = toAmount(m.groups.price) || 0;
      const total = toAmount(m.groups.total) || 0;
      const needsReview = Math.abs(qty * price - total) > Math.max(0.01, total * 0.05);
      items.push({
        nazwa: name,
        ilość: qty,
        cena: price,
        wartość: total,
        kategoria: "inne",
        pewność: needsReview ? "niska" : "wysoka",
        surowyWiersz: line,
        needsReview,
      });
      continue;
    }

    // Próbuj format bez "=" (qty price total)
    m = line.match(ITEM_RE_WITHOUT_EQ);
    if (m && m.groups) {
      const name = cleanOcrLine(m.groups.name);
      if (!name || name.length < 2 || !HAS_LETTER_RE.test(name)) continue;
      const qty = toAmount(m.groups.qty) || 1;
      const price = toAmount(m.groups.price) || 0;
      const total = toAmount(m.groups.total) || 0;
      if (qty <= 0 || price <= 0 || total <= 0) continue;
      const needsReview = Math.abs(qty * price - total) > Math.max(0.01, total * 0.05);
      items.push({
        nazwa: name,
        ilość: qty,
        cena: price,
        wartość: total,
        kategoria: "inne",
        pewność: needsReview ? "niska" : "wysoka",
        surowyWiersz: line,
        needsReview,
      });
      continue;
    }

    // Format tylko nazwa + wartość
    m = line.match(ITEM_RE_TOTAL_ONLY);
    if (m && m.groups) {
      const name = cleanOcrLine(m.groups.name);
      const total = toAmount(m.groups.total) || 0;
      if (!name || name.length < 2 || !HAS_LETTER_RE.test(name)) continue;
      if (/razem|suma|do zapł|total|należn/i.test(name.toLowerCase())) continue;
      items.push({
        nazwa: name,
        ilość: 1,
        cena: total,
        wartość: total,
        kategoria: "inne",
        pewność: "średnia",
        surowyWiersz: line,
        needsReview: true,
      });
    }
  }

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

  // NIP
  const nip = extractNip(rawText);

  // Numer dokumentu
  const numerDokumentu = extractNumerDokumentu(rawText, lines);

  // Data
  const data = extractDate(lines);

  // Godzina
  const godzina = extractTime(lines);

  // Suma końcowa (priorytet: DO ZAPŁATY > SUMA PLN > RAZEM > SUMA)
  let suma: ParsedField<number> = { value: null, pewność: "niska" };
  for (let i = lines.length - 1; i >= 0; i--) {
    if (isSumaLine(lines[i])) {
      const amt = extractSumaAmount(lines[i]);
      if (amt != null) {
        suma = { value: amt, pewność: "wysoka" };
        break;
      }
    }
  }
  // Fallback: jeśli nie znaleziono przez słowa kluczowe, bierzemy ostatnią kwotę w tekście
  if (!suma.value) {
    const allAmounts = findAmountsPL(rawText);
    if (allAmounts.length > 0) {
      suma = { value: allAmounts[allAmounts.length - 1], pewność: "średnia" };
    }
  }

  // Waluta
  const waluta = pole("PLN", false);

  // Płatność
  const płatność = extractPłatność(lines);

  // Pozycje
  const items = parseItems(lines);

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
    adres: undefined,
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
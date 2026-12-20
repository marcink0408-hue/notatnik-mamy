// Notatnik Mamy – parser paragonów z wykorzystaniem Overlay (współrzędne OCR.space).
// Grupuje słowa w wiersze na podstawie współrzędnej Top i Height, zachowuje kolejność produktów,
// oddziela nagłówek, sekcje VAT, rabaty i stopkę płatności.

import type { OcrWord, OcrOverlay, OcrParsedResult, ReceiptItemOcr, ReceiptHeaderOcr } from "./receiptTypes";
import { parseAmountPL, findAmountsPL, findDatesISO } from "@/utils/format";
import { applyStoreCorrections } from "./storeProfiles";

const SUMA_KEYWORDS = [
  /do\s*zapł/i,
  /do\s*zapłac/i,
  /razem/i,
  /suma\s*pln/i,
  /suma/i,
  /total/i,
  /należn/i,
];

const SKIP_LINE_KEYWORDS = [
  /nip/i, /data/i, /godzina/i, /kasjer/i, /kasa\s/i, /fiskal/i,
  /podatek|vat/i, /sprzedaż/i, /gotów|karta|blik|przelew/i,
  /reszta/i, /terminal/i, /kwota/i,
];

function normText(s: string): string {
  return s
    .toUpperCase()
    .replace(/[ĄĆĘŁŃÓŚŹŻ]/g, (c) => ({ Ą: "A", Ć: "C", Ę: "E", Ł: "L", Ń: "N", Ó: "O", Ś: "S", Ź: "Z", Ż: "Z" }[c] || c))
    .replace(/[^A-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function groupWordsIntoLines(overlay: OcrOverlay | undefined): { text: string; top: number; height: number; words: OcrWord[] }[] {
  if (!overlay?.Lines?.length) return [];

  const allWords: OcrWord[] = overlay.Lines.flatMap((line) => line.Words || []);
  if (allWords.length === 0) return [];

  allWords.sort((a, b) => a.Top - b.Top || a.Left - b.Left);

  const rows: { text: string; top: number; height: number; words: OcrWord[] }[] = [];

  for (const word of allWords) {
    let placed = false;
    for (const row of rows) {
      const halfHeight = Math.max(row.height, word.Height) / 2;
      if (Math.abs(word.Top - row.top) <= halfHeight + 4) {
        row.words.push(word);
        row.top = Math.min(row.top, word.Top);
        row.height = Math.max(row.height, word.Height);
        placed = true;
        break;
      }
    }
    if (!placed) {
      rows.push({
        text: word.WordText,
        top: word.Top,
        height: word.Height,
        words: [word],
      });
    }
  }

  for (const row of rows) {
    row.words.sort((a, b) => a.Left - b.Left);
    row.text = row.words.map((w) => w.WordText).join(" ");
  }

  rows.sort((a, b) => a.top - b.top);

  return rows;
}

function isHeaderFooterLine(text: string): boolean {
  const low = text.toLowerCase();
  if (SKIP_LINE_KEYWORDS.some((re) => re.test(low))) return true;
  if (/^\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4}/.test(text)) return true;
  if (/^\d{1,2}:\d{2}/.test(text)) return true;
  if (/NIP/i.test(text)) return true;
  return false;
}

function looksLikeItemLine(text: string): boolean {
  const t = normText(text);
  const hasLetter = /[A-ZĄĆĘŁŃÓŚŹŻ]/.test(t);
  const hasAmount = /\d+[.,]\d{1,2}/.test(text);
  return hasLetter && hasAmount;
}

function parseItemAmounts(text: string): { qty: number | null; price: number | null; total: number | null } {
  const amounts = findAmountsPL(text);
  if (amounts.length < 2) return { qty: null, price: null, total: null };

  const total = amounts[amounts.length - 1];

  const qtyMatch = text.match(/^(\d+[.,]\d+|\d+)\s*[×x\*]\s*/);
  let qty: number | null = null;
  let price: number | null = null;

  if (qtyMatch) {
    qty = parseAmountPL(qtyMatch[1]);
    const afterQty = text.slice(qtyMatch[0].length);
    const priceMatch = afterQty.match(/^(\d+[.,]\d{1,4})\s*(?:zł|pln)?\s*(?:=\s*)?/i);
    if (priceMatch) {
      price = parseAmountPL(priceMatch[1]);
    }
  }

  if (!price && amounts.length >= 2) {
    price = amounts[amounts.length - 2];
  }

  if (!qty) qty = 1;

  return { qty, price, total };
}

function extractNip(text: string): string | null {
  const patterns = [
    /NIP\s*[:]?\s*(\d{2}[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}|\d{10})/i,
    /\b(\d{3}[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2})\b/,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const norm = m[m.length - 1].replace(/[\s\-]/g, "");
      if (norm.length === 10) return norm;
    }
  }
  return null;
}

function extractDate(text: string): string | null {
  const dates = findDatesISO(text);
  if (dates.length) return dates[0];
  return null;
}

function extractTotal(lines: { text: string; top: number }[]): number | null {
  for (let i = lines.length - 1; i >= 0; i--) {
    const low = lines[i].text.toLowerCase();
    if (SUMA_KEYWORDS.some((re) => re.test(low))) {
      const amounts = findAmountsPL(lines[i].text);
      if (amounts.length > 0) {
        return amounts[amounts.length - 1];
      }
    }
  }
  return null;
}

function extractStore(lines: { text: string; top: number }[]): string | null {
  for (const line of lines.slice(0, 4)) {
    if (isHeaderFooterLine(line.text)) continue;
    if (line.text.length >= 2 && line.text.length <= 60 && /[a-ząćęłńóśźżA-ZĄĆĘŁŃÓŚŹŻ]/.test(line.text)) {
      return line.text.trim();
    }
  }
  return null;
}

export function parseOcrSpaceOverlay(
  ocrResult: OcrParsedResult,
  nipHint?: string | null
): {
  header: ReceiptHeaderOcr;
  items: ReceiptItemOcr[];
  needsReview: string[];
  checks: Array<{ ok: boolean; message: string }>;
  storeProfileMatched: boolean;
} {
  const needsReview: string[] = [];
  const checks: Array<{ ok: boolean; message: string }> = [];
  const rawText = ocrResult.ParsedText || "";

  const nip = nipHint || extractNip(rawText);
  const { correctedText, applied: storeMatched } = applyStoreCorrections(rawText, nip);

  const rows = groupWordsIntoLines(ocrResult.Overlay);

  let lines: { text: string; top: number }[];
  if (rows.length === 0) {
    const textLines = (correctedText || rawText).split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
    lines = textLines.map((t, i) => ({ text: t, top: i * 20 }));
  } else {
    lines = rows.map((r) => ({ text: r.text, top: r.top }));
  }

  const sklep = extractStore(lines);
  const data = extractDate(rawText);

  const header: ReceiptHeaderOcr = {
    sklep: sklep || "",
    nip,
    data,
    numerDokumentu: null,
    suma: null,
    metodaPłatności: null,
  };

  if (!sklep) needsReview.push("sprzedawcę (sklep)");
  if (!nip) needsReview.push("NIP");
  if (!data) needsReview.push("datę");

  const sumaParagonu = extractTotal(lines);
  header.suma = sumaParagonu;
  if (!sumaParagonu) needsReview.push("sumę końcową");

  const items: ReceiptItemOcr[] = [];

  for (const line of lines) {
    const text = line.text;
    if (isHeaderFooterLine(text)) continue;
    if (!looksLikeItemLine(text)) continue;

    const { qty, price, total } = parseItemAmounts(text);
    if (!qty || !price || !total) continue;

    const nazwa = text
      .replace(/^\d+[.,]\d+|\d+\s*[×x\*]\s*/, "")
      .replace(/\d+[.,]\d{1,4}\s*(?:zł|pln)?\s*=\s*\d+[.,]\d{1,4}\s*(?:zł|pln)?\s*$/i, "")
      .replace(/\d+[.,]\d{1,4}\s*(?:zł|pln)?\s+\d+[.,]\d{1,4}\s*(?:zł|pln)?\s*$/i, "")
      .trim();

    const needsItemReview = Math.abs(qty * price - total) > Math.max(0.01, total * 0.05);

    items.push({
      nazwa: nazwa || "Nieznany produkt",
      ilość: qty,
      cena: price,
      wartość: total,
      surowyWiersz: text,
      surowyTekstOcr: text,
      skorygowana: false,
      needsReview: needsItemReview,
      pewność: needsItemReview ? "niska" : "wysoka",
      kategoria: "Inne",
    });
  }

  const sumaPozycji = items.reduce((a, it) => a + it.wartość, 0);
  const diff = sumaParagonu ? Math.abs(sumaPozycji - sumaParagonu) : null;

  if (items.length && sumaParagonu != null) {
    const tolerance = Math.max(0.02, sumaParagonu * 0.02);
    if (diff! > tolerance) {
      checks.push({
        ok: false,
        message: `Suma pozycji (${sumaPozycji.toFixed(2)} zł) różni się od sumy paragonu (${sumaParagonu.toFixed(2)} zł) – sprawdź rozpoznane produkty.`,
      });
      needsReview.push("sumę (niezgodność z pozycjami)");
    } else {
      checks.push({ ok: true, message: `Suma pozycji zgadza się z sumą końcową (${sumaParagonu.toFixed(2)} zł).` });
    }
  } else if (!items.length && sumaParagonu) {
    checks.push({ ok: false, message: "Nie wykryto pozycji paragonu – wpisz je ręcznie przed zapisaniem." });
    needsReview.push("pozycje");
  }

  return {
    header,
    items,
    needsReview: [...new Set(needsReview)],
    checks,
    storeProfileMatched: storeMatched,
  };
}

export function parseOcrSpaceFallback(
  parsedText: string,
  nipHint?: string | null
): {
  header: ReceiptHeaderOcr;
  items: ReceiptItemOcr[];
  needsReview: string[];
  checks: Array<{ ok: boolean; message: string }>;
  storeProfileMatched: boolean;
} {
  const lines = parsedText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .map((t, i) => ({ text: t, top: i * 20 }));

  const nip = nipHint || extractNip(parsedText);
  const { correctedText, applied: storeMatched } = applyStoreCorrections(parsedText, nip);

  const sklep = extractStore(lines);
  const data = extractDate(correctedText);
  const sumaParagonu = extractTotal(lines);

  const header: ReceiptHeaderOcr = {
    sklep: sklep || "",
    nip,
    data,
    numerDokumentu: null,
    suma: sumaParagonu,
    metodaPłatności: null,
  };

  const needsReview: string[] = [];
  if (!sklep) needsReview.push("sprzedawcę (sklep)");
  if (!nip) needsReview.push("NIP");
  if (!data) needsReview.push("datę");
  if (!sumaParagonu) needsReview.push("sumę końcową");

  const items: ReceiptItemOcr[] = [];

  for (const line of lines) {
    const text = line.text;
    if (isHeaderFooterLine(text)) continue;
    if (!looksLikeItemLine(text)) continue;

    const { qty, price, total } = parseItemAmounts(text);
    if (!qty || !price || !total) continue;

    const nazwa = text
      .replace(/^\d+[.,]\d+|\d+\s*[×x\*]\s*/, "")
      .replace(/\d+[.,]\d{1,4}\s*(?:zł|pln)?\s*=\s*\d+[.,]\d{1,4}\s*(?:zł|pln)?\s*$/i, "")
      .replace(/\d+[.,]\d{1,4}\s*(?:zł|pln)?\s+\d+[.,]\d{1,4}\s*(?:zł|pln)?\s*$/i, "")
      .trim();

    const needsItemReview = Math.abs(qty * price - total) > Math.max(0.01, total * 0.05);

    items.push({
      nazwa: nazwa || "Nieznany produkt",
      ilość: qty,
      cena: price,
      wartość: total,
      surowyWiersz: text,
      surowyTekstOcr: text,
      skorygowana: false,
      needsReview: needsItemReview,
      pewność: needsItemReview ? "niska" : "wysoka",
      kategoria: "Inne",
    });
  }

  const checks: Array<{ ok: boolean; message: string }> = [];
  const sumaPozycji = items.reduce((a, it) => a + it.wartość, 0);
  const diff = sumaParagonu ? Math.abs(sumaPozycji - sumaParagonu) : null;

  if (items.length && sumaParagonu != null) {
    const tolerance = Math.max(0.02, sumaParagonu * 0.02);
    if (diff! > tolerance) {
      checks.push({
        ok: false,
        message: `Suma pozycji (${sumaPozycji.toFixed(2)} zł) różni się od sumy paragonu (${sumaParagonu.toFixed(2)} zł) – sprawdź rozpoznane produkty.`,
      });
      needsReview.push("sumę (niezgodność z pozycjami)");
    } else {
      checks.push({ ok: true, message: `Suma pozycji zgadza się z sumą końcową (${sumaParagonu.toFixed(2)} zł).` });
    }
  } else if (!items.length && sumaParagonu) {
    checks.push({ ok: false, message: "Nie wykryto pozycji paragonu – wpisz je ręcznie przed zapisaniem." });
    needsReview.push("pozycje");
  }

  return {
    header,
    items,
    needsReview: [...new Set(needsReview)],
    checks,
    storeProfileMatched: storeMatched,
  };
}
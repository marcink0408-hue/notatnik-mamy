// Notatnik Mamy – parser paragonów z wykorzystaniem Overlay (współrzędne OCR.space).
// Grupuje słowa w wiersze na podstawie współrzędnej Top i Height, zachowuje kolejność produktów,
// oddziela nagłówek, sekcje VAT, rabaty i stopkę płatności.

import type { OcrWord, OcrOverlay, OcrParsedResult, ReceiptItemOcr, ReceiptHeaderOcr } from "./receiptTypes";
import { findAmountsPL, findDatesISO } from "@/utils/format";
import { parseReceiptItemsFromText } from "./receiptLineParser";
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

function groupWordsIntoLines(overlay: OcrOverlay | undefined): { text: string; top: number; height: number; words: OcrWord[] }[] {
  if (!overlay?.Lines?.length) return [];

  // Nie ufamy gotowym Overlay.Lines: OCR.space potrafi połączyć dwa sąsiednie
  // produkty w jedną linię. Odtwarzamy wiersze z pionowych współrzędnych słów.
  const allWords = overlay.Lines.flatMap((line) => line.Words || [])
    .filter((word) => word.WordText?.trim() && Number.isFinite(word.Top) && Number.isFinite(word.Height))
    .sort((a, b) => (a.Top + a.Height / 2) - (b.Top + b.Height / 2) || a.Left - b.Left);

  const groups: Array<{ words: OcrWord[]; top: number; bottom: number; center: number }> = [];
  for (const word of allWords) {
    const top = word.Top;
    const bottom = word.Top + Math.max(word.Height, 1);
    const center = (top + bottom) / 2;
    let best: { words: OcrWord[]; top: number; bottom: number; center: number } | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (const group of groups) {
      const overlap = Math.max(0, Math.min(bottom, group.bottom) - Math.max(top, group.top));
      const minHeight = Math.max(1, Math.min(bottom - top, group.bottom - group.top));
      const distance = Math.abs(center - group.center);
      if (overlap / minHeight >= 0.28 || distance <= minHeight * 0.42) {
        if (distance < bestDistance) {
          best = group;
          bestDistance = distance;
        }
      }
    }

    if (!best) {
      groups.push({ words: [word], top, bottom, center });
    } else {
      best.words.push(word);
      best.top = Math.min(best.top, top);
      best.bottom = Math.max(best.bottom, bottom);
      best.center = best.words.reduce((sum, item) => sum + item.Top + item.Height / 2, 0) / best.words.length;
    }
  }

  return groups
    .map((group) => {
      const words = group.words.sort((a, b) => a.Left - b.Left);
      return {
        text: words.map((word) => word.WordText).join(" ").trim(),
        top: group.top,
        height: group.bottom - group.top,
        words,
      };
    })
    .filter((line) => line.text.length > 0)
    .sort((a, b) => a.top - b.top);
}
function isHeaderFooterLine(text: string): boolean {
  const low = text.toLowerCase();
  if (SKIP_LINE_KEYWORDS.some((re) => re.test(low))) return true;
  if (/^\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4}/.test(text)) return true;
  if (/^\d{1,2}:\d{2}/.test(text)) return true;
  if (/NIP/i.test(text)) return true;
  return false;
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
  // Pobieraj sumę tylko z jawnej etykiety, nigdy z ostatniej przypadkowej liczby.
  const priorities = [
    /do\s*zapł(?:aty|acenia)?/i,
    /kwota\s*do\s*zapł/i,
    /^razem\b/i,
    /suma\s*pln/i,
    /^suma\b(?!\s*(?:pozycji|rabat|vat))/i,
    /^należn/i,
  ];
  for (const pattern of priorities) {
    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i].text.trim();
      if (!pattern.test(line)) continue;
      const amounts = findAmountsPL(line);
      if (amounts.length > 0) return amounts[amounts.length - 1];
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

  const parsedItems = parseReceiptItemsFromText(correctedText || rawText);
  const items: ReceiptItemOcr[] = parsedItems.map((item) => {
    const name = item.nazwa.toLocaleLowerCase("pl");
    let category = "Produkty spożywcze";
    if (/jaj|ser|mle|jogurt|masł|śmietan|twaróg|nabiał/.test(name)) category = "Nabiał";
    else if (/filet|kurczak|mięs|wołow|wieprz|indyk|schab|kiełbas|szynk|wędlin/.test(name)) category = "Mięso";
    else if (/bułk|chleb|pieczyw|tarta|mąk|piekarn/.test(name)) category = "Piekarnia";
    else if (/jabł|banan|pomidor|ogórek|ziemniak|marchew|owoc|warzyw/.test(name)) category = "Owoce i warzywa";
    else if (/woda|sok|napój|cola|kawa|herbat/.test(name)) category = "Napoje";
    return { nazwa: item.nazwa, ilość: item.ilość, jednostka: item.jednostka, cena: item.cena, wartość: item.wartość, surowyWiersz: item.surowyWiersz, surowyTekstOcr: item.surowyWiersz, skorygowana: false, needsReview: item.needsReview, pewność: item.pewność, kategoria: category };
  });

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

  const parsedItems = parseReceiptItemsFromText(correctedText || parsedText);
  const items: ReceiptItemOcr[] = parsedItems.map((item) => {
    const name = item.nazwa.toLocaleLowerCase("pl");
    let category = "Produkty spożywcze";
    if (/jaj|ser|mle|jogurt|masł|śmietan|twaróg|nabiał/.test(name)) category = "Nabiał";
    else if (/filet|kurczak|mięs|wołow|wieprz|indyk|schab|kiełbas|szynk|wędlin/.test(name)) category = "Mięso";
    else if (/bułk|chleb|pieczyw|tarta|mąk|piekarn/.test(name)) category = "Piekarnia";
    else if (/jabł|banan|pomidor|ogórek|ziemniak|marchew|owoc|warzyw/.test(name)) category = "Owoce i warzywa";
    else if (/woda|sok|napój|cola|kawa|herbat/.test(name)) category = "Napoje";
    return { nazwa: item.nazwa, ilość: item.ilość, jednostka: item.jednostka, cena: item.cena, wartość: item.wartość, surowyWiersz: item.surowyWiersz, surowyTekstOcr: item.surowyWiersz, skorygowana: false, needsReview: item.needsReview, pewność: item.pewność, kategoria: category };
  });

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
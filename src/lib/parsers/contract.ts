// Notatnik Mamy – parser umowy (parsers/contract.ts).
// Pola zgodnie z sekcją 2: rodzaj umowy, nazwa kontrahenta/firmy, data rozpoczęcia,
// data zakończenia, okres obowiązywania, kwota zobowiązania, częstotliwość płatności,
// terminy płatności.

import type { DocumentType } from "../../types";
import { ParserResult, ParsedField, pole, dataZTekstu, kwotaZTekstu } from "./base";

function parseAmountToken(token: string | null): number | null {
  if (token == null) return null;
  const v = parseFloat(token.replace(",", ".").replace(/\s/g, ""));
  return Number.isFinite(v) ? v : null;
}

function findAmountAfter(text: string, labelRe: RegExp): number | null {
  const m = (text || "").match(new RegExp(labelRe.source + "[^\\d]{0,60}?(\\d+[.,]\\d{1,4})", "i"));
  return m ? parseAmountToken(m[1]) : null;
}

function findDateAfter(text: string, labelRe: RegExp): string | null {
  const m = (text || "").match(new RegExp(labelRe.source + "[^\\d]{0,40}?(\\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})", "i"));
  return m ? m[1] : null;
}

export function parseContractDocument(text: string): ParserResult {
  const pola: Record<string, ParsedField> = {};
  const wymagająUwagi: string[] = [];
  const pageSources: Record<string, number> = {};

  const lines = (text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // Nazwa kontrahenta / firmy (pierwsza znacząca linia)
  const nazwa = pole(lines.length ? lines[0] : null, true);
  pola.nazwa = nazwa;
  pola.kontrahent = nazwa;
  if (!nazwa.value) wymagająUwagi.push("nazwę");

  // Rodzaj umowy
  const rodzajMatch = (text || "").match(/umowa[^\n]{0,60}/i);
  const rodzaj = rodzajMatch ? pole(rodzajMatch[0].trim(), false) : pole(null, false);
  pola.rodzajUmowy = rodzaj;

  // Daty
  const data = dataZTekstu(text);
  pola.data = data;

  const dataRozpoczęcia = pole(findDateAfter(text, /rozpoczęcia|od|początek/i), false);
  pola.dataRozpoczęcia = dataRozpoczęcia;

  const dataZakończenia = pole(findDateAfter(text, /zakończenia|końca|do/i), false);
  pola.dataZakończenia = dataZakończenia;
  if (!dataZakończenia.value) wymagająUwagi.push("datę końca umowy");

  // Okres obowiązywania
  const okresMatch = (text || "").match(/okres[^\d]{0,40}?(\d{1,3})\s*(miesi|cza|rok|lata)/i);
  pola.okresObowiązywania = pole(okresMatch ? okresMatch[1] : null, false);

  // Kwota zobowiązania
  const kwotaZobowiązania = findAmountAfter(text, /kwota|zobowiązanie|wartość|cena/i);
  pola.kwotaZobowiązania = pole(kwotaZobowiązania, false);
  pola.kwota = pole(kwotaZobowiązania ?? null, false);

  // Częstotliwość płatności
  const częstotliwośćMatch = (text || "").match(/co\s*(miesi|tydzień|kwartał|rok)/i);
  pola.częstotliwośćPłatności = pole(częstotliwośćMatch ? częstotliwośćMatch[0] : null, false);

  // Terminy płatności
  const terminyMatch = (text || "").match(/termin[^\d]{0,40}płatności[^\d]{0,40}(\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})/i);
  pola.terminyPłatności = pole(terminyMatch ? terminyMatch[1] : null, false);

  if (!nazwa.value || !dataZakończenia.value) {
    wymagająUwagi.push("nazwę lub datę końca umowy");
  }

  return {
    typ: "Umowa" as DocumentType,
    pola,
    wymagająUwagi: [...new Set(wymagająUwagi)],
    surowyTekst: text,
    pageSources,
  };
}

// Notatnik Mamy – parser paska wypłaty (parsers/payslip.ts).
// Pola zgodnie z sekcją 2: okres rozliczeniowy, data wypłaty, wynagrodzenie netto,
// inne składniki wypłaty, potrącenia, kwota faktycznie wypłacona.
// Nie zapisujemy imienia, nazwiska, PESEL, adresu ani danych pracownika.

import type { DocumentType } from "../../types";
import { ParserResult, ParsedField, pole, kwotaZTekstu, dataZTekstu } from "./base";

function parseAmountToken(token: string | null): number | null {
  if (token == null) return null;
  const v = parseFloat(token.replace(",", ".").replace(/\s/g, ""));
  return Number.isFinite(v) ? v : null;
}

function findAmountAfter(text: string, labelRe: RegExp): number | null {
  const m = (text || "").match(new RegExp(labelRe.source + "[^\\d]{0,60}?(\\d+[.,]\\d{1,4})", "i"));
  return m ? parseAmountToken(m[1]) : null;
}

function findPeriod(text: string): string | null {
  const m =
    (text || "").match(/okres[^\d]{0,40}?(\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})\s*[-–]\s*(\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})/i) ||
    (text || "").match(/(\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})\s*[-–]\s*(\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})/);
  if (!m) return null;
  return `${m[1]} - ${m[2]}`;
}

export function parsePayslipDocument(text: string): ParserResult {
  const pola: Record<string, ParsedField> = {};
  const wymagająUwagi: string[] = [];
  const pageSources: Record<string, number> = {};

  const lines = (text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // Pracodawca (tylko nazwa firmy, nie dane pracownika)
  const pracodawca = pole(lines.length ? lines[0] : null, true);
  pola.pracodawca = pracodawca;

  // Okres rozliczeniowy
  const okres = findPeriod(text);
  pola.okresRozliczeniowy = pole(okres, false);
  if (!okres) wymagająUwagi.push("okres rozliczeniowy");

  // Data wypłaty
  const dataWypłatyMatch = (text || "").match(/data[^\d]{0,40}(wypłaty|płatności|przelewu)[^\d]{0,40}(\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})/i);
  const dataWypłaty = dataWypłatyMatch ? pole(dataWypłatyMatch[dataWypłatyMatch.length - 1], false) : pole(null, false);
  pola.dataWypłaty = dataWypłaty;

  const data = dataZTekstu(text);
  pola.data = data;

  // Wynagrodzenie brutto / netto
  const brutto = findAmountAfter(text, /brutto/i);
  const netto = findAmountAfter(text, /netto/i);
  pola.wynagrodzenieBrutto = pole(brutto, false);
  pola.wynagrodzenieNetto = pole(netto, false);
  if (!netto) wymagająUwagi.push("wynagrodzenie netto");

  // Inne składniki wypłaty (kwota)
  const skladniki = findAmountAfter(text, /składnik|dodatek|premia|dodatkowy/i);
  pola.skladnikiWypłaty = pole(skladniki, false);

  // Potrącenia (kwota)
  const potrącenia = findAmountAfter(text, /potrącen|składka|ubezpiecz|podatek/i);
  pola.potrącenia = pole(potrącenia, false);

  // Kwota faktycznie wypłacona (przelew na konto)
  const wypłacona = findAmountAfter(text, /wypłacona|do wypłaty|przelew|na konto/i);
  pola.kwotaWypłacona = pole(wypłacona ?? netto ?? null, false);
  pola.kwota = pola.kwotaWypłacona; // kompatybilność wsteczna

  if (!pola.kwotaWypłacona.value || !data.value) {
    wymagająUwagi.push("kwotę wypłatę lub datę");
  }

  return {
    typ: "Pasek wypłaty" as DocumentType,
    pola,
    wymagająUwagi: [...new Set(wymagająUwagi)],
    surowyTekst: text,
    pageSources,
  };
}

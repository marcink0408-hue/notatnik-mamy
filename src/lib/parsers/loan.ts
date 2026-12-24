// Notatnik Mamy – parser kredytu/harmonogramu rat (parsers/loan.ts).
// Pola zgodnie z sekcją 2: nazwa zobowiązania, kwota raty, liczba rat, liczba rat pozostałych,
// terminy rat, saldo pozostałe do spłaty, oprocentowanie.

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

function findIntAfter(text: string, labelRe: RegExp): number | null {
  const m = (text || "").match(new RegExp(labelRe.source + "[^\\d]{0,40}?(\\d{1,3})", "i"));
  return m ? parseInt(m[1], 10) : null;
}

export function parseLoanDocument(text: string): ParserResult {
  const pola: Record<string, ParsedField> = {};
  const wymagająUwagi: string[] = [];
  const pageSources: Record<string, number> = {};

  const lines = (text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // Nazwa zobowiązania
  const nazwa = pole(lines.length ? lines[0] : null, true);
  pola.nazwa = nazwa;
  if (!nazwa.value) wymagająUwagi.push("nazwę");

  // Kwota raty
  const kwotaRaty = findAmountAfter(text, /rata|kwota raty|rata miesięczna/i);
  pola.kwotaRaty = pole(kwotaRaty, false);
  if (!kwotaRaty) wymagająUwagi.push("kwotę raty");

  // Liczba rat
  const liczbaRatMatch = (text || "").match(/(\d{1,3})\s*(rat|raty|ratę)/i);
  const liczbaRat = liczbaRatMatch ? parseInt(liczbaRatMatch[1], 10) : null;
  pola.liczbaRat = pole(liczbaRat ? String(liczbaRat) : null, true);
  if (!liczbaRat) wymagająUwagi.push("liczbę rat");

  // Liczba rat pozostałych
  const pozostałeMatch = (text || "").match(/pozostał[^\d]{0,40}?(\d{1,3})\s*rat/i) ||
    (text || "").match(/do spłaty[^\d]{0,40}?(\d{1,3})\s*rat/i);
  const pozostałeRat = pozostałeMatch ? parseInt(pozostałeMatch[1], 10) : null;
  pola.pozostałeRat = pole(pozostałeRat ? String(pozostałeRat) : null, false);

  // Terminy rat
  const terminyMatch = (text || "").match(/termin[^\d]{0,40}rat[^\d]{0,40}(\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})/i);
  pola.terminyRat = pole(terminyMatch ? terminyMatch[1] : null, false);

  // Saldo pozostałe do spłaty
  const saldoMatch = (text || "").match(/saldo[^\d]{0,40}?(\d+[.,]\\d{1,4})/i) ||
    (text || "").match(/pozostało do spłaty[^\d]{0,40}?(\d+[.,]\\d{1,4})/i);
  const saldo = saldoMatch ? parseAmountToken(saldoMatch[1]) : null;
  pola.saldo = pole(saldo, false);

  // Oprocentowanie
  const oprocentowanieMatch = (text || "").match(/oprocentowanie[^\\d]*(\\d+[.,]?\\d*)\\s*%/i);
  pola.oprocentowanie = pole(oprocentowanieMatch ? oprocentowanieMatch[1] : null, false);

  const data = dataZTekstu(text);
  pola.data = data;

  return {
    typ: "Kredyt/harmonogram rat" as DocumentType,
    pola,
    wymagająUwagi: [...new Set(wymagająUwagi)],
    surowyTekst: text,
    pageSources,
  };
}

// Notatnik Mamy – parser kredytu/harmonogramu rat (parsers/loan.ts).

import type { DocumentType } from "../../types";
import { ParserResult, ParsedField, pole, kwotaZTekstu, dataZTekstu } from "./base";

export function parseLoanDocument(text: string): ParserResult {
  const pola: Record<string, ParsedField> = {};
  const wymagająUwagi: string[] = [];

  const lines = (text || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const nazwa = pole(lines.length ? lines[0] : null, true);
  pola.nazwa = nazwa;
  if (!nazwa.value) wymagająUwagi.push("nazwa");

  const kwotaRaty = kwotaZTekstu(text);
  pola.kwotaRaty = kwotaRaty;
  if (!kwotaRaty.value) wymagająUwagi.push("kwota raty");

  const liczbaMatch = (text || "").match(/(\d{1,3})\s*(rat|raty|ratę)/i);
  pola.liczbaRat = pole(liczbaMatch ? liczbaMatch[1] : null, true);
  if (!liczbaMatch) wymagająUwagi.push("liczbę rat");

  const data = dataZTekstu(text);
  pola.data = data;

  const oprocentowanieMatch = (text || "").match(/oprocentowanie[^\d]*(\d+[.,]?\d*)\s*%/i);
  pola.oprocentowanie = pole(oprocentowanieMatch ? oprocentowanieMatch[1] : null, false);

  return {
    typ: "Kredyt/harmonogram rat" as DocumentType,
    pola,
    wymagająUwagi,
    surowyTekst: text,
  };
}
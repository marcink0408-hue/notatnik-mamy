// Notatnik Mamy – parser umowy (parsers/contract.ts).

import type { DocumentType } from "../../types";
import { ParserResult, ParsedField, pole, dataZTekstu } from "./base";

export function parseContractDocument(text: string): ParserResult {
  const pola: Record<string, ParsedField> = {};
  const wymagająUwagi: string[] = [];

  const lines = (text || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const nazwa = pole(lines.length ? lines[0] : null, true);
  pola.nazwa = nazwa;
  if (!nazwa.value) wymagająUwagi.push("nazwa");

  const data = dataZTekstu(text);
  pola.data = data;

  const endMatch = (text || "").match(/(data[\s\-:]*końca|termin[\s\-:]*końca|do[\s\-:]*)[^\d]*(\d{1,2}[.\-]\d{1,2}[.\-]\d{2,4})/i);
  pola.dataKońca = pole(endMatch ? endMatch[2] : null, true);
  if (!endMatch) wymagająUwagi.push("data końca");

  return {
    typ: "Umowa" as DocumentType,
    pola,
    wymagająUwagi,
    surowyTekst: text,
  };
}
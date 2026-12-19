// Notatnik Mamy – parser zakupu internetowego (parsers/online.ts).

import type { DocumentType } from "../../types";
import { ParserResult, ParsedField, pole, kwotaZTekstu, dataZTekstu, numerDokumentuZTekstu } from "./base";

export function parseOnlinePurchaseDocument(text: string): ParserResult {
  const pola: Record<string, ParsedField> = {};
  const wymagająUwagi: string[] = [];

  const lines = (text || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const nazwa = pole(lines.length ? lines[0] : null, true);
  pola.nazwa = nazwa;
  if (!nazwa.value) wymagająUwagi.push("nazwa");

  const kwota = kwotaZTekstu(text);
  pola.kwota = kwota;
  if (!kwota.value) wymagająUwagi.push("kwota");

  const data = dataZTekstu(text);
  pola.data = data;
  if (!data.value) wymagająUwagi.push("data");

  const numer = numerDokumentuZTekstu(text);
  pola.numerZamówienia = numer;

  const sklepMatch = lines.find(l => /sklep|sprzedawca|store/i.test(l));
  pola.sklep = pole(sklepMatch ? sklepMatch.replace(/sklep|sprzedawca|store/i, "").replace(/^[:.\-#\s]+/, "").trim() : null, false);

  return {
    typ: "Zakup internetowy" as DocumentType,
    pola,
    wymagająUwagi,
    surowyTekst: text,
  };
}
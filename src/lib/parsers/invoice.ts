// Notatnik Mamy – parser faktury/rachunku (parsers/invoice.ts).

import type { DocumentType } from "../../types";
import { ParserResult, ParsedField, pole, kwotaZTekstu, dataZTekstu, nipZTekstu, numerDokumentuZTekstu } from "./base";

export function parseInvoiceDocument(text: string): ParserResult {
  const pola: Record<string, ParsedField> = {};
  const wymagająUwagi: string[] = [];

  const kwota = kwotaZTekstu(text);
  pola.kwota = kwota;
  if (!kwota.value) wymagająUwagi.push("kwota");

  const data = dataZTekstu(text);
  pola.data = data;
  if (!data.value) wymagająUwagi.push("data");

  const nip = nipZTekstu(text);
  pola.nip = nip;

  const numer = numerDokumentuZTekstu(text);
  pola.numerDokumentu = numer;

  // Dostawca – pierwsza znacząca linia
  const lines = (text || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const dostawca = pole(lines.length ? lines[0] : null, true);
  pola.dostawca = dostawca;

  // Termin płatności
  const termMatch = (text || "").match(/termin[\s\-:]*płatności[^\d]*(\d{1,2}[.\-]\d{1,2}[.\-]\d{2,4})/i);
  pola.terminPłatności = pole(termMatch ? termMatch[1] : null, false);

  return {
    typ: "Faktura/rachunek" as DocumentType,
    pola,
    wymagająUwagi,
    surowyTekst: text,
  };
}
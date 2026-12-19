// Notatnik Mamy – parser paska wypłaty (parsers/payslip.ts).

import type { DocumentType } from "../../types";
import { ParserResult, ParsedField, pole, kwotaZTekstu, dataZTekstu } from "./base";

export function parsePayslipDocument(text: string): ParserResult {
  const pola: Record<string, ParsedField> = {};
  const wymagająUwagi: string[] = [];

  const kwota = kwotaZTekstu(text);
  pola.kwota = kwota;
  if (!kwota.value) wymagająUwagi.push("kwota");

  const data = dataZTekstu(text);
  pola.data = data;
  if (!data.value) wymagająUwagi.push("data");

  const lines = (text || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const pracodawca = pole(lines.length ? lines[0] : null, true);
  pola.pracodawca = pracodawca;

  const nettoMatch = (text || "").match(/netto[^\d]*(\d+[.,]\d{1,4})/i);
  pola.kwotaNetto = pole(nettoMatch ? nettoMatch[1] : null, false);

  return {
    typ: "Pasek wypłaty" as DocumentType,
    pola,
    wymagająUwagi,
    surowyTekst: text,
  };
}
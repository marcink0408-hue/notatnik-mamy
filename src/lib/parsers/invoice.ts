// Notatnik Mamy – parser faktury/rachunku (parsers/invoice.ts).
// Pola zgodnie z sekcją 2: sprzedawca, NIP, numer faktury, data wystawienia, data sprzedaży,
// termin płatności, netto, VAT, brutto, pozostało do zapłaty.
// Numer rachunku bankowego NIE jest zapisywany (redakcja).

import type { DocumentType } from "../../types";
import {
  ParserResult,
  ParsedField,
  pole,
  kwotaZTekstu,
  dataZTekstu,
  nipZTekstu,
  numerDokumentuZTekstu,
} from "./base";

function parseAmountToken(token: string | null): number | null {
  if (token == null) return null;
  const v = parseFloat(token.replace(",", ".").replace(/\s/g, ""));
  return Number.isFinite(v) ? v : null;
}

function findAmountAfter(text: string, labelRe: RegExp): number | null {
  const m = (text || "").match(new RegExp(labelRe.source + "[^\\d]{0,40}?(\\d+[.,]\\d{1,4})", "i"));
  return m ? parseAmountToken(m[1]) : null;
}

export function parseInvoiceDocument(text: string): ParserResult {
  const pola: Record<string, ParsedField> = {};
  const wymagająUwagi: string[] = [];
  const pageSources: Record<string, number> = {};

  const lines = (text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // Sprzedawca / dostawca
  const dostawca = pole(lines.length ? lines[0] : null, true);
  pola.dostawca = dostawca;
  pola.sprzedawca = dostawca;
  if (!dostawca.value) wymagająUwagi.push("sprzedawcę");

  // NIP sprzedawcy
  const nip = nipZTekstu(text);
  pola.nip = nip;
  if (!nip.value) wymagająUwagi.push("NIP sprzedawcy");

  // Numer dokumentu / faktury
  const numer = numerDokumentuZTekstu(text);
  pola.numerDokumentu = numer;
  pola.numerFaktury = numer;
  if (!numer.value) wymagająUwagi.push("numer faktury");

  // Daty – wystawienia i sprzedaży
  const data = dataZTekstu(text);
  pola.data = data;
  pola.dataWystawienia = data;
  if (!data.value) wymagająUwagi.push("datę wystawienia");

  const dataSprzedazyMatch =
    (text || "").match(/data[^\d]{0,40}(sprzedaży|wykonania|dostawy)[^\d]{0,40}(\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})/i) ||
    (text || "").match(/(\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})[^\d]{0,40}(sprzedaży|wykonania|dostawy)/i);
  const dataSprzedazy = dataSprzedazyMatch ? pole(dataSprzedazyMatch[dataSprzedazyMatch.length - 1], false) : pole(null, false);
  pola.dataSprzedazy = dataSprzedazy;

  // Termin płatności
  const termMatch = (text || "").match(/termin[^\d]{0,40}płatności[^\d]{0,40}(\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})/i);
  pola.terminPłatności = pole(termMatch ? termMatch[1] : null, false);

  // Kwoty – netto, VAT, brutto
  const kwotaNetto = findAmountAfter(text, /netto/i);
  const vatKwota = findAmountAfter(text, /vat/i);
  const kwotaBrutto = findAmountAfter(text, /brutto|razem|do zapł|suma/i);

  const fallbackKwota = kwotaZTekstu(text);
  if (kwotaBrutto == null && fallbackKwota.value != null) {
    pola.brutto = pole(fallbackKwota.value, false);
    pola.kwota = fallbackKwota;
  } else {
    pola.brutto = pole(kwotaBrutto, false);
    pola.kwota = pole(kwotaBrutto ?? null, false);
  }

  pola.netto = pole(kwotaNetto, false);
  pola.vat = pole(vatKwota, false);

  // Kwota pozostała do zapłaty
  const pozostaleMatch = (text || "").match(/pozostał[^\d]{0,40}?(\d+[.,]\\d{1,4})/i) ||
    (text || "").match(/do zapłaty[^\d]{0,40}?(\d+[.,]\\d{1,4})/i);
  const pozostale = pozostaleMatch ? parseAmountToken(pozostaleMatch[1]) : null;
  pola.pozostaleDoZaplaty = pole(pozostale, false);

  if (!dostawca.value || !data.value || !pola.brutto.value) {
    wymagająUwagi.push("sprzedawcę, datę lub kwotę");
  }

  return {
    typ: "Faktura/rachunek" as DocumentType,
    pola,
    wymagająUwagi: [...new Set(wymagająUwagi)],
    surowyTekst: text,
    pageSources,
  };
}

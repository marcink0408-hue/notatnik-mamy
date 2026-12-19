// Notatnik Mamy – parser paragonu sklepowego (parsers/receipt.ts).

import type { DocumentType } from "../../types";
import { ParserResult, ParsedField, pole, kwotaZTekstu, dataZTekstu, nipZTekstu, numerDokumentuZTekstu, sprzedawcaZTekstu } from "./base";
import { parseAmountPL, findAmountsPL, findDatesISO } from "@/utils/format";

export interface ReceiptItemParsed {
  nazwa: string;
  ilość: number;
  cena: number;
  kategoria: string;
  pewność: "wysoka" | "średnia" | "niska";
}

export function parseReceiptDocument(text: string): ParserResult {
  const lines = (text || "").split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
  const pola: Record<string, ParsedField> = {};
  const wymagająUwagi: string[] = [];

  const store = sprzedawcaZTekstu(lines);
  pola.sprzedawca = store;
  if (!store.value) wymagająUwagi.push("sprzedawca");

  const nip = nipZTekstu(text);
  pola.nip = nip;

  const documentNumber = numerDokumentuZTekstu(text);
  pola.numerDokumentu = documentNumber;

  const date = dataZTekstu(text);
  pola.data = date;
  if (!date.value) wymagająUwagi.push("data");

  const total = kwotaZTekstu(text);
  pola.kwota = total;
  if (!total.value) wymagająUwagi.push("kwota");

  // Pozycje paragonu
  const itemRe = /^(?<name>.+?)\s+(?<qty>\d+[.,]\d+|\d+)\s*[×x\*]\s*(?<price>\d+[.,]\d{1,4})\s*(?:zł|pln)?\s*=\s*(?<total>\d+[.,]\d{1,4})\s*(?:zł|pln)?\s*$/i;
  const items: ReceiptItemParsed[] = [];
  for (const line of lines) {
    const low = line.toLowerCase();
    if (/razem|suma|do zapł|do zapłac|total|należn|podatek|vat|gotów|karta|nip|data|nr /i.test(low)) continue;
    const m = line.match(itemRe);
    if (!m) continue;
    const name = m.groups!.name.replace(/[:;|•·,;]+$/, "").trim();
    if (!name || name.length < 2) continue;
    const qty = parseAmountPL(m.groups!.qty) || 1;
    const price = parseAmountPL(m.groups!.price) || 0;
    const totalLine = parseAmountPL(m.groups!.total) || 0;
    const needsReview = Math.abs(qty * price - totalLine) > Math.max(0.01, totalLine * 0.05);
    items.push({ nazwa: name, ilość: qty, cena: price, kategoria: "inne", pewność: needsReview ? "niska" : "wysoka" });
  }
  pola.pozycje = { value: items, pewność: items.length ? "wysoka" : "niska" };
  if (!items.length) wymagająUwagi.push("pozycje");

  return {
    typ: "Paragon sklepowy" as DocumentType,
    pola,
    wymagająUwagi,
    surowyTekst: text,
  };
}
// Notatnik Mamy – parser gwarancji/dowodu zakupu (parsers/warranty.ts).

import type { DocumentType } from "../../types";
import { ParserResult, ParsedField, pole, kwotaZTekstu, dataZTekstu } from "./base";

export function parseWarrantyDocument(text: string): ParserResult {
  const pola: Record<string, ParsedField> = {};
  const wymagająUwagi: string[] = [];

  const lines = (text || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const produkt = pole(lines.length ? lines[0] : null, true);
  pola.produkt = produkt;
  if (!produkt.value) wymagająUwagi.push("produkt");

  const data = dataZTekstu(text);
  pola.dataZakupu = data;
  if (!data.value) wymagająUwagi.push("data zakupu");

  const okresMatch = (text || "").match(/gwarancja[^\d]*(\d{1,3})\s*miesi/i);
  pola.okresMiesięcy = pole(okresMatch ? okresMatch[1] : null, false);

  const sklepMatch = lines.find(l => /sklep|sprzedawca/i.test(l));
  pola.sklep = pole(sklepMatch ? sklepMatch.replace(/sklep|sprzedawca/i, "").replace(/^[:.\-#\s]+/, "").trim() : null, false);

  return {
    typ: "Gwarancja/dowód zakupu" as DocumentType,
    pola,
    wymagająUwagi,
    surowyTekst: text,
  };
}
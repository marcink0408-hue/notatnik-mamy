// Notatnik Mamy – parser gwarancji/dowodu zakupu (parsers/warranty.ts).
// Pola zgodnie z sekcją 2: nazwa produktu, sprzedawca, data zakupu, okres gwarancji,
// data końca gwarancji, cena zakupu.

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

export function parseWarrantyDocument(text: string): ParserResult {
  const pola: Record<string, ParsedField> = {};
  const wymagająUwagi: string[] = [];
  const pageSources: Record<string, number> = {};

  const lines = (text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // Nazwa produktu
  const produkt = pole(lines.length ? lines[0] : null, true);
  pola.produkt = produkt;
  if (!produkt.value) wymagająUwagi.push("produkt");

  // Sprzedawca
  const sklepMatch = lines.find((l) => /sklep|sprzedawca/i.test(l));
  const sklep = sklepMatch ? pole(sklepMatch.replace(/sklep|sprzedawca/i, "").replace(/^[.:#\s\-]+/, "").trim(), false) : pole(null, false);
  pola.sklep = sklep;

  // Data zakupu
  const dataZakupu = dataZTekstu(text);
  pola.dataZakupu = dataZakupu;
  if (!dataZakupu.value) wymagająUwagi.push("datę zakupu");

  // Okres gwarancji (miesiące)
  const okresMatch = (text || "").match(/gwarancja[^\d]{0,40}?(\d{1,3})\s*miesi/i);
  const okresMiesięcy = okresMatch ? parseInt(okresMatch[1], 10) : null;
  pola.okresMiesięcy = pole(okresMiesięcy ? String(okresMiesięcy) : null, false);

  // Data końca gwarancji
  const dataKońcaMatch = (text || "").match(/gwarancja[^\d]{0,40}(do|końca|wygaśnięcia)[^\d]{0,40}(\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})/i);
  const dataKońca = dataKońcaMatch ? pole(dataKońcaMatch[dataKońcaMatch.length - 1], false) : pole(null, false);
  pola.dataKońca = dataKońca;
  if (!dataKońca.value) wymagająUwagi.push("datę końca gwarancji");

  // Cena zakupu
  const cenaZakupu = findAmountAfter(text, /cena|zakupu|wartość|kwota/i);
  pola.cenaZakupu = pole(cenaZakupu, false);
  pola.kwota = kwotaZTekstu(text); // kompatybilność wsteczna

  return {
    typ: "Gwarancja/dowód zakupu" as DocumentType,
    pola,
    wymagająUwagi: [...new Set(wymagająUwagi)],
    surowyTekst: text,
    pageSources,
  };
}

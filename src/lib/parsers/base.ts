// Notatnik Mamy – bazowy parser dokumentów (parsers/base.ts).
// Każde pole zwracane jest z wskaźnikiem pewności (wysoka / średnia / niska).

import type { DocumentType } from "../../types";
import { parseAmountPL, parseDateToISO, findDatesISO, findAmountsPL } from "@/utils/format";

export type Pewność = "wysoka" | "średnia" | "niska";

export interface ParsedField<T = any> {
  value: T;
  pewność: Pewność;
}

export interface ParserResult {
  typ: DocumentType;
  pola: Record<string, ParsedField>;
  wymagająUwagi: string[];
  surowyTekst?: string;
  // Nazwa pola -> numer strony (1-based), z której pochodzi informacja. Opcjonalne.
  pageSources?: Record<string, number>;
}

function pewnośćZTekstu(znaleziono: boolean, puste: boolean): Pewność {
  if (puste) return "niska";
  return znaleziono ? "wysoka" : "średnia";
}

export function pole<T>(wartość: T | null, wymagane: boolean = true): ParsedField<T> {
  const puste = !wartość && wartość !== 0;
  return {
    value: (wartość ?? null) as T,
    pewność: pewnośćZTekstu(!puste, puste),
  };
}

export function kwotaZTekstu(text: string): ParsedField<number> {
  const amounts = findAmountsPL(text || "");
  const v = amounts.length ? amounts[amounts.length - 1] : null;
  return pole(v, true);
}

export function dataZTekstu(text: string): ParsedField<string> {
  const dates = findDatesISO(text || "");
  const v = dates.length ? dates[0] : null;
  return pole(v, true);
}

export function nipZTekstu(text: string): ParsedField<string> {
  const m = (text || "").match(/\b\d{3}[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}\b/);
  const v = m ? m[0].replace(/[\s\-]/g, "") : null;
  const poprawny = v ? v.length === 10 : false;
  return {
    value: v ?? null,
    pewność: poprawny ? "wysoka" : v ? "średnia" : "niska",
  };
}

export function numerDokumentuZTekstu(text: string): ParsedField<string> {
  const patterns = [
    /nr(?:[\s\-:])?(?:dokumentu|paragonu|faktury)?[\s\-:]*([A-Z0-9]{3,}[A-Z0-9\-\/]*)/i,
    /numer[\s\-:]*dokumentu[\s\-:]*([A-Z0-9]{3,}[A-Z0-9\-\/]*)/i,
  ];
  for (const re of patterns) {
    const m = (text || "").match(re);
    if (m) return pole(m[1].trim());
  }
  return pole(null, false);
}

export function sprzedawcaZTekstu(lines: string[]): ParsedField<string> {
  for (let i = 0; i < Math.min(4, lines.length); i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (/nip|data|suma|razem|zapł|total|kwota|numer/i.test(line)) continue;
    if (/^ul\.|^al\.|^pl\.|^\d{2}-\d{3}/.test(line)) continue;
    if (line.length > 1 && line.length < 60) {
      return pole(line, true);
    }
  }
  return pole(null, false);
}
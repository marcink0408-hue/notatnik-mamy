// Notatnik Mamy – wyszukiwarka globalna (search.ts).
// Indeks w pamięci budowany z magazynu. Wyszukiwanie niewrażliwe na wielkość litery i polskie znaki.

import type { Transaction, Document, Obligation, Warranty, ReceiptItem } from "./types";

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (c) => ({ ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z" }[c] || c))
    .replace(/[^a-z0-9]/g, " ")
    .trim();
}

function tokenize(s: string): string[] {
  return normalizeText(s).split(/\s+/).filter(Boolean);
}

export interface SearchResult {
  typ: "transakcja" | "dokument" | "obligation" | "warranty" | "produkt";
  id: string;
  nazwa: string;
  kwota?: number;
  data?: string;
  kategoria?: string;
  sprzedawca?: string;
  matchScore: number;
}

export function buildIndex(data: {
  transactions: Transaction[];
  documents: Document[];
  obligations: Obligation[];
  warranties: Warranty[];
  receiptItems: ReceiptItem[];
}) {
  const index: Array<{
    typ: string;
    id: string;
    tokens: string[];
    nazwa: string;
    kwota?: number;
    data?: string;
    kategoria?: string;
    sprzedawca?: string;
  }> = [];

  for (const t of data.transactions) {
    index.push({
      typ: "transakcja",
      id: t.id,
      tokens: tokenize(`${t.sprzedawca || ""} ${t.kategoria} ${t.opis || ""}`),
      nazwa: t.sprzedawca || "Transakcja",
      kwota: t.kwota,
      data: t.data,
      kategoria: t.kategoria,
      sprzedawca: t.sprzedawca,
    });
  }
  for (const d of data.documents) {
    index.push({
      typ: "dokument",
      id: d.id,
      tokens: tokenize(`${d.nazwaPliku} ${d.sprzedawca || ""} ${d.kategoria || ""} ${JSON.stringify(d.polaRozpoznane || {})}`),
      nazwa: d.nazwaPliku,
      data: `${d.rok}-${String(d.miesiąc).padStart(2, "0")}-01`,
      kategoria: d.kategoria,
      sprzedawca: d.sprzedawca,
    });
  }
  for (const o of data.obligations) {
    index.push({
      typ: "obligation",
      id: o.id,
      tokens: tokenize(`${o.nazwa} ${JSON.stringify(o.harmonogram || [])}`),
      nazwa: o.nazwa,
      kwota: o.saldo,
      data: o.dataKońca,
    });
  }
  for (const w of data.warranties) {
    index.push({
      typ: "warranty",
      id: w.id,
      tokens: tokenize(`${w.produkt} ${w.sklep}`),
      nazwa: w.produkt,
      data: w.dataWygaśnięcia,
      sprzedawca: w.sklep,
    });
  }
  for (const it of data.receiptItems) {
    index.push({
      typ: "produkt",
      id: it.id,
      tokens: tokenize(`${it.nazwa} ${it.kategoria}`),
      nazwa: it.nazwa,
      kwota: it.ilość * it.cena,
      kategoria: it.kategoria,
    });
  }

  return index;
}

export function searchIndex(index: ReturnType<typeof buildIndex>, query: string): SearchResult[] {
  const qTokens = tokenize(query);
  if (qTokens.length === 0) return [];

  const results = index.map((item) => {
    let matches = 0;
    for (const qt of qTokens) {
      if (item.tokens.some((t) => t.includes(qt) || qt.includes(t))) matches += 1;
    }
    const matchScore = matches / qTokens.length;
    return { ...item, matchScore };
  });

  return results
    .filter((r) => r.matchScore > 0)
    .sort((a, b) => b.matchScore - a.matchScore || (b.kwota || 0) - (a.kwota || 0))
    .map((r) => ({
      typ: r.typ as SearchResult["typ"],
      id: r.id,
      nazwa: r.nazwa,
      kwota: r.kwota,
      data: r.data,
      kategoria: r.kategoria,
      sprzedawca: r.sprzedawca,
      matchScore: r.matchScore,
    }));
}
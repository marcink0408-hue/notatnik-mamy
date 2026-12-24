// Odczyt wyciągu CSV i przypisywanie operacji.
export type Op = "wydatek" | "przychód" | "przelew" | "oszczędności";
export type Rules = Record<string, { kierunek: Op; kategoria: string }>;
export interface Row { data: string; kontrahent: string; tytuł: string; kwota: number }

export function parseCsv(text: string): string[][] {
  const head = text.split(/\r?\n/).find((l) => /data/i.test(l) && /kwota|obci|uzna/i.test(l)) || "";
  const d = ["\t", ";", ","].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const rows: string[][] = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i], row = rows[rows.length - 1];
    if (c === '"') { if (quoted && text[i + 1] === '"') { row[row.length - 1] += '"'; i++; } else quoted = !quoted; }
    else if (!quoted && c === d) row.push("");
    else if (!quoted && c === "\n") rows.push([""]);
    else if (c !== "\r") row[row.length - 1] += c;
  }
  return rows.filter((r) => r.some((x) => x.trim()));
}

export const COLUMNS = [
  { key: "data", label: "Data", re: /data (transakcji|operacji)|^data/i },
  { key: "kontrahent", label: "Kontrahent", re: /kontrahent|odbiorca|nadawca/i },
  { key: "tytuł", label: "Tytuł", re: /tytu|opis/i },
  { key: "kwota", label: "Kwota", re: /kwota|obci/i },
  { key: "uznania", label: "Wpływy (jeśli osobna kolumna)", re: /uznani|wpływ/i },
];

const money = (s = "") => Number(s.replace(/[^\d,.\-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")) || 0;
const iso = (s = "") => { const m = s.match(/(\d{2})[.\-/](\d{2})[.\-/](\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : s.match(/\d{4}-\d{2}-\d{2}/)?.[0] || ""; };

export function toRows(table: string[][], start: number, cols: Record<string, number>): Row[] {
  return table.slice(start + 1).map((r) => ({
    data: iso(r[cols.data]), kontrahent: (r[cols.kontrahent] || "").trim(), tytuł: (r[cols["tytuł"]] || "").trim(),
    kwota: money(r[cols.kwota]) || money(r[cols.uznania]),
  })).filter((r) => r.data && r.kwota);
}

export const ruleKey = (r: Row) => `${r.kontrahent}${r["tytuł"]}`.toLowerCase().replace(/[^a-ząćęłńóśźż]/g, "").slice(0, 80) || "brak";

const BUILT_IN: [RegExp, Op | null, string][] = [
  [/smart saver|oszczędno|lokat/i, "oszczędności", "Oszczędności"],
  [/przelew własny|spłata karty/i, "przelew", "Przelewy własne"],
  [/rata\b|raty\b|kredyt|pożyczk|leasing/i, null, "Raty i kredyty"],
  [/pgnig|tauron|vectra|orange|t-mobile|polkomtel|play\b|upc|wodoci|czynsz|spółdzielnia|energa|enea/i, null, "Rachunki i media"],
  [/lux ?med|apteka|medicover|przychodnia|stomatolog/i, null, "Zdrowie"],
  [/netflix|spotify|hbo|disney|kino/i, null, "Rozrywka"],
  [/biedronka|lidl|kaufland|auchan|żabka|zabka|carrefour|dino|netto/i, null, "Jedzenie"],
  [/orlen|shell|circle k|bp\b|paliw|uber|bolt/i, null, "Transport"],
  [/wynagrodzeni|pensja|wypłata|emerytur|renta\b/i, null, "Wynagrodzenie"],
];

export function classify(r: Row, rules: Rules): { kierunek: Op; kategoria: string } {
  if (rules[ruleKey(r)]) return rules[ruleKey(r)];
  const sign: Op = r.kwota < 0 ? "wydatek" : "przychód";
  const hit = BUILT_IN.find(([re]) => re.test(`${r["tytuł"]} ${r.kontrahent}`));
  return { kierunek: hit?.[1] || sign, kategoria: hit?.[2] || "Inne" };
}

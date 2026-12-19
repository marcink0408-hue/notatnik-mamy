// Notatnik Mamy – aliasy produktów (aliases.ts).
// Zapamiętuje poprawki OCR i automatycznie stosuje je przy kolejnych importach.

import type { ProductAlias } from "./types";

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (c) => ({ ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z" }[c] || c))
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

// Odległość Levenshteina
function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = [];
  for (let i = 0; i <= m; i++) dp[i] = [i];
  for (let j = 0; j <= n; j++) dp[0] = dp[0] || [];
  for (let j = 1; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

export function findAlias(aliases: ProductAlias[], rozpoznanyTekst: string): ProductAlias | null {
  const norm = normalizeText(rozpoznanyTekst);
  if (!norm) return null;

  // Dokładne dopasowanie po normalizacji
  for (const alias of aliases) {
    if (normalizeText(alias.rozpoznanyTekst) === norm) return alias;
  }

  // Przybliżone (Levenshteina) – próg 30% długości krótszego napisu
  let best: ProductAlias | null = null;
  let bestDist = Infinity;
  for (const alias of aliases) {
    const an = normalizeText(alias.rozpoznanyTekst);
    const d = levenshtein(norm, an);
    const threshold = Math.max(3, Math.ceil(Math.min(norm.length, an.length) * 0.3));
    if (d <= threshold && d < bestDist) {
      bestDist = d;
      best = alias;
    }
  }
  return best;
}

export function applyAlias(rozpoznanyTekst: string, aliases: ProductAlias[]): {
  nazwa: string;
  kategoria: string;
  sprzedawca?: string;
  automatycznie: boolean;
  źródło: "alias" | "brak";
} {
  const alias = findAlias(aliases, rozpoznanyTekst);
  if (alias) {
    return {
      nazwa: alias.poprawionaNazwa,
      kategoria: alias.kategoria,
      sprzedawca: alias.sprzedawca,
      automatycznie: true,
      źródło: "alias",
    };
  }
  return { nazwa: rozpoznanyTekst, kategoria: "inne", automatycznie: false, źródło: "brak" };
}

// Zapis nowego aliasa (po zatwierdzeniu przez użytkownika)
export function createAlias(
  rozpoznanyTekst: string,
  poprawionaNazwa: string,
  kategoria: string,
  sprzedawca?: string,
  automatycznie = false
): Partial<ProductAlias> {
  return {
    rozpoznanyTekst: normalizeText(rozpoznanyTekst),
    poprawionaNazwa,
    kategoria,
    sprzedawca,
    zapamiętaneAutomatycznie: automatycznie,
  };
}
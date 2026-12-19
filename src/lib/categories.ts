// Notatnik Mamy – kategoryzacja słownikiem (categories.ts).
// Słowa kluczowe po polsku z ręczną zmianą.

export type ExpenseCategory =
  | "spożywcze"
  | "chemia"
  | "elektronika"
  | "odzież"
  | "paliwo"
  | "leki"
  | "opłaty mieszkaniowe"
  | "media"
  | "rozrywka"
  | "inne";

export const CATEGORY_KEYWORDS: Record<ExpenseCategory, string[]> = {
  spożywcze: ["biedronka", "lidl", "auchan", "kaufland", "tesco", "carrefour", "spożyw", "warzywo", "owoc", "mięso", "nabiał", "piekarn", "cukiernia"],
  chemia: ["drogeria", "rossmann", "super-pharm", "selgros", "chemia", "kosmetyk", "mydełko", "szampon", "pasta"],
  elektronika: ["media expert", "rtv euro agd", "x-kom", "morele", "allegro", "elektronik", "telefon", "laptop", "samsung", "apple"],
  odzież: ["reserved", "cropp", "house", "mohito", "sinsay", "h&m", "zara", "odzież", "ubranie", "buty", "obuwie"],
  paliwo: ["orlen", "lotos", "shell", "bp", "stacja paliw", "paliwo", "benzyna", "olej napędowy"],
  leki: ["apteka", "lek", "tabletki", "suplement", "witamina", "farmacja"],
  "opłaty mieszkaniowe": ["spółdzielnia", "wspólnota", "czynsz", "gospodarka", "najem"],
  media: ["prąd", "gaz", "woda", "internet", "telefon", "telewizja", "netflix", "player", "polsat", "orange", "play", "t-mobile", "plus"],
  rozrywka: ["kino", "teatr", "basen", "siłownia", "klub", "pub", "restauracja", "pizza", "kebab", "mc donald", "subway"],
  inne: [],
};

export function categorizeByKeywords(text: string, sprzedawca?: string): ExpenseCategory {
  const haystack = ((sprzedawca || "") + " " + (text || "")).toLowerCase();
  for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some(kw => haystack.includes(kw.toLowerCase()))) {
      return cat as ExpenseCategory;
    }
  }
  return "inne";
}

export const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  spożywcze: "Spożywcze",
  chemia: "Chemia i kosmetyki",
  elektronika: "Elektronika",
  odzież: "Odzież",
  paliwo: "Paliwo",
  leki: "Leki",
  "opłaty mieszkaniowe": "Opłaty mieszkaniowe",
  media: "Media",
  rozrywka: "Rozrywka",
  inne: "Inne",
};
export type DocumentCategory = "Wydatek" | "Paragon" | "Dokument" | "Rachunek" | "Przychód" | "Oszczędność" | "Dług";

export interface Classification {
  category: DocumentCategory;
  confidence: Confidence;
  score: number;
  reasons: string[];
}

const CONFIDENCE: Record<DocumentCategory, { words: string[]; weight: number; exclude?: string[] }> = {
  Paragon: {
    words: ["paragon", "razem", "do zapłaty", "suma", "nip", "kasjer", "kasa fiskalna", "fiskalny", "reszta", "paragon fiskalny"],
    weight: 1.0,
  },
  Rachunek: {
    words: ["faktura", "prąd", "gaz", "woda", "internet", "telefon", "media", "ogrzewanie", "dostawca", "termin płatności", "okres od", "okres do", "rachunek", "wezwanie do zapłaty"],
    weight: 1.0,
  },
  Przychód: {
    words: ["wynagrodzenie", "wynagrod", "przelew", "wpłata", "przychód", "wypłata", "świadczenie", "dodatek", "refundacja", "przelew przychodzący"],
    weight: 1.0,
  },
  Oszczędność: {
    words: ["lokata", "oszczędności", "rachunek oszczędnościowy", "depozyt", "lokata bankowa", "konto oszczędnościowe"],
    weight: 1.0,
  },
  Dług: {
    words: ["kredyt", "pożyczka", "spłata", "raty", "harmonogram", "zobowiązanie", "umowa kredytowa", "dług", "kredytowy"],
    weight: 1.0,
  },
  Wydatek: {
    words: ["faktura", "zakup", "zamówienie", "potwierdzenie zakupu", "faktura vat", "fakturę"],
    weight: 0.8,
  },
  Dokument: {
    words: ["umowa", "akt", "zaświadczenie", "odpis", "dokument", "regulamin"],
    weight: 0.4,
  },
};

function countMatches(text: string, words: string[]): number {
  let n = 0;
  for (const w of words) {
    if (text.includes(w)) n += 1;
  }
  return n;
}

export function classifyDocument(text: string, preferred?: DocumentCategory): Classification {
  const t = text.toLowerCase();
  const scores: Record<DocumentCategory, number> = {} as Record<DocumentCategory, number>;
  const matched: Record<DocumentCategory, string[]> = {} as Record<DocumentCategory, string[]>;

  for (const cat of Object.keys(CONFIDENCE) as DocumentCategory[]) {
    const words = CONFIDENCE[cat].words;
    const hits = words.filter((w) => t.includes(w));
    matched[cat] = hits;
    scores[cat] = hits.length * CONFIDENCE[cat].weight;
  }

  // Paragon ma wyższy priorytet niż wydatek przy paragonopodobnych śladach.
  if (scores.Paragon > 0 && scores.Wydatek > 0 && scores.Paragon >= scores.Wydatek) {
    scores.Wydatek = 0;
  }

  let best: DocumentCategory = "Dokument";
  let bestScore = 0;
  let secondScore = 0;
  for (const cat of Object.keys(scores) as DocumentCategory[]) {
    if (scores[cat] > bestScore) {
      secondScore = bestScore;
      bestScore = scores[cat];
      best = cat;
    } else if (scores[cat] > secondScore) {
      secondScore = scores[cat];
    }
  }

  if (preferred && scores[preferred] > 0) {
    best = preferred;
  }

  const reasons = matched[best].slice(0, 5).map((w) => `wykryto "${w}"`);
  if (reasons.length === 0) reasons.push("brak wyraźnych wskazówek w treści");

  let confidence: Confidence = "low";
  if (bestScore >= 2 && bestScore >= secondScore * 1.5 + 0.5) confidence = "high";
  else if (bestScore >= 1 && bestScore > secondScore) confidence = "medium";

  return { category: best, confidence, score: bestScore, reasons };
}

import { dbService } from "../services/database";

const DEFAULT_CATEGORIES = [
  { name: "Jedzenie", type: "expense" as const },
  { name: "Dom", type: "expense" as const },
  { name: "Transport", type: "expense" as const },
  { name: "Zdrowie", type: "expense" as const },
  { name: "Rozrywka", type: "expense" as const },
  { name: "Ubrania", type: "expense" as const },
  { name: "Rachunki", type: "expense" as const },
  { name: "Inne", type: "expense" as const },
  { name: "Wynagrodzenie", type: "income" as const },
  { name: "Dodatkowe dochody", type: "income" as const },
  { name: "Świadczenia", type: "income" as const },
  { name: "Inne przychody", type: "income" as const },
];

export async function ensureDefaultCategories(): Promise<void> {
  try {
    const existing = await dbService.getOnce("categories", "all");
    if (existing) return;

    for (const cat of DEFAULT_CATEGORIES) {
      await dbService.add("categories", cat);
    }
  } catch {
    // Silently ignore - categories may already exist
  }
}
import { dbService } from "../services/database";

const LS_KEYS = {
  notes: "sprawy",
  receipts: "receipts",
  documents: "documents",
  media: "mediaEntries",
  income: "incomeEntries",
  ai: "notatnikMamy.ai",
  categories: "notatnikMamy.categories",
  settings: "notatnikMamy.settings",
} as const;

interface LegacyItem {
  id?: string;
  [key: string]: any;
}

function getJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function isMigratedRecord(item: any): boolean {
  return item && typeof item === "object" && item.id && !item._migrated;
}

export function hasLegacyData(): boolean {
  return Object.values(LS_KEYS).some((key) => !!localStorage.getItem(key));
}

export async function runMigration(): Promise<{
  migrated: string[];
  skipped: string[];
}> {
  const migrated: string[] = [];
  const skipped: string[] = [];

  // Check if already migrated
  const settings = await dbService.getOnce("settings", "app");
  if (settings && settings.migrated) {
    skipped.push("already migrated");
    return { migrated, skipped };
  }

  // Migrate notes from localStorage
  const existingNotes = getJson<LegacyItem[]>(LS_KEYS.notes);
  if (existingNotes?.length) {
    const seen = new Set<string>();
    for (const n of existingNotes) {
      if (!isMigratedRecord(n)) continue;
      const id = n.id || Date.now().toString(36);
      if (seen.has(id)) continue;
      seen.add(id);
      await dbService.add("notes", {
        text: n.text || n.tekst || "",
        category: n.category || n.kategoria || "Do uporządkowania",
        important: !!n.important || !!n.wazne,
      });
    }
    migrated.push(`notatki (${existingNotes.length})`);
  } else {
    skipped.push("notatki (brak danych)");
  }

  // Migrate receipts from localStorage
  const existingReceipts = getJson<LegacyItem[]>(LS_KEYS.receipts);
  if (existingReceipts?.length) {
    const seen = new Set<string>();
    for (const r of existingReceipts) {
      if (!isMigratedRecord(r)) continue;
      const id = r.id || Date.now().toString(36);
      if (seen.has(id)) continue;
      seen.add(id);
      await dbService.add("receipts", {
        store: r.store || r.sklep || "",
        date: r.date || "",
        total: Number(r.total || r.suma || 0),
        category: r.category || r.kategoria || "Inne",
        items: r.items || r.pozycje || "",
        description: r.description || r.opis || "",
        imageUrl: r.imageUrl || r.plikUrl || undefined,
      });
    }
    migrated.push(`paragony (${existingReceipts.length})`);
  } else {
    skipped.push("paragony (brak danych)");
  }

  // Migrate documents from localStorage
  const existingDocuments = getJson<LegacyItem[]>(LS_KEYS.documents);
  if (existingDocuments?.length) {
    const seen = new Set<string>();
    for (const d of existingDocuments) {
      if (!isMigratedRecord(d)) continue;
      const id = d.id || Date.now().toString(36);
      if (seen.has(id)) continue;
      seen.add(id);
      await dbService.add("documents", {
        name: d.name || d.nazwa || "",
        type: d.type || d.typ || "Inne",
        date: d.date || "",
        warrantyEnd: d.warrantyEnd || d.gwarancjaDo || undefined,
        description: d.description || d.opis || "",
      });
    }
    migrated.push(`dokumenty (${existingDocuments.length})`);
  } else {
    skipped.push("dokumenty (brak danych)");
  }

  // Migrate media/bills from localStorage
  const existingMedia = getJson<LegacyItem[]>(LS_KEYS.media);
  if (existingMedia?.length) {
    const seen = new Set<string>();
    for (const m of existingMedia) {
      if (!isMigratedRecord(m)) continue;
      const id = m.id || Date.now().toString(36);
      if (seen.has(id)) continue;
      seen.add(id);
      await dbService.add("bills", {
        type: m.type || m.mediaTyp || "Inne",
        date: m.date || "",
        amount: Number(m.amount || m.kwota || 0),
        category: m.category || "Rachunki i media",
        description: m.description || m.opis || "",
        periodFrom: m.periodFrom || m.okresOd || undefined,
        periodTo: m.periodTo || m.okresDo || undefined,
      });
    }
    migrated.push(`media/rachunki (${existingMedia.length})`);
  } else {
    skipped.push("media (brak danych)");
  }

  // Migrate income from localStorage
  const existingIncome = getJson<LegacyItem[]>(LS_KEYS.income);
  if (existingIncome?.length) {
    const seen = new Set<string>();
    for (const inc of existingIncome) {
      if (!isMigratedRecord(inc)) continue;
      const id = inc.id || Date.now().toString(36);
      if (seen.has(id)) continue;
      seen.add(id);
      await dbService.add("incomes", {
        source: inc.source || inc.zrodlo || "",
        date: inc.date || "",
        amount: Number(inc.amount || inc.kwota || 0),
        category: inc.category || (inc.opis ? "Dodatkowe dochody" : "Wynagrodzenie"),
        description: inc.description || inc.opis || "",
      });
    }
    migrated.push(`przychody (${existingIncome.length})`);
  } else {
    skipped.push("przychody (brak danych)");
  }

  // Migrate AI config from localStorage
  const existingAi = getJson<LegacyItem>(LS_KEYS.ai);
  if (existingAi) {
    await dbService.set("settings", "ai", {
      aiProvider: existingAi.endpoint ? "openrouter" : "",
      aiApiKey: existingAi.key || "",
      aiModel: existingAi.model || "",
      aiEndpoint: existingAi.endpoint || "",
    });
    migrated.push("ustawienia AI");
  } else {
    skipped.push("ustawienia AI (brak danych)");
  }

  // Mark migration as complete
  await dbService.set("settings", "app", {
    migrated: true,
    migratedAt: new Date().toISOString(),
  });
  migrated.push("flaga migracji");

  return { migrated, skipped };
}
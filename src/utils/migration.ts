import { dbService } from "../services/database";
import { COLLECTIONS } from "../services/database";

export interface LegacyNotes {
  id: string;
  data: string;
  tekst: string;
  wazne?: boolean;
  kategoria?: string;
}

export interface LegacyReceipt {
  id: string;
  typ: string;
  data: string;
  sklep: string;
  suma: number;
  kategoria: string;
  pozycje: string;
  opis?: string;
  plikUrl?: string;
  storagePath?: string;
  createdAt: string;
}

export interface LegacyDocument {
  id: string;
  nazwa: string;
  typ: string;
  data: string;
  gwarancjaDo?: string;
  opis?: string;
  fileUrl?: string;
  storagePath?: string;
  createdAt: string;
}

export interface LegacyMedia {
  id: string;
  mediaTyp: string;
  data: string;
  okresOd?: string;
  okresDo?: string;
  kwota: number;
  opis?: string;
  fileUrl?: string;
  storagePath?: string;
  createdAt: string;
}

export interface LegacyIncome {
  id: string;
  zrodlo: string;
  data: string;
  kwota: number;
  opis?: string;
  createdAt: string;
}

export interface LegacyAiConfig {
  endpoint?: string;
  key?: string;
  model?: string;
}

const LS_KEYS = {
  notes: "sprawy",
  receipts: "receipts",
  documents: "documents",
  media: "mediaEntries",
  income: "incomeEntries",
  ai: "notatnikMamy.ai",
} as const;

function getJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function hasLegacyData(): boolean {
  return Object.values(LS_KEYS).some((key) => !!localStorage.getItem(key));
}

export async function migrateLegacyData(userId: string): Promise<{
  migrated: string[];
  skipped: string[];
}> {
  const migrated: string[] = [];
  const skipped: string[] = [];

  const existingNotes = getJson<LegacyNotes[]>(LS_KEYS.notes);
  const existingReceipts = getJson<LegacyReceipt[]>(LS_KEYS.receipts);
  const existingDocuments = getJson<LegacyDocument[]>(LS_KEYS.documents);
  const existingMedia = getJson<LegacyMedia[]>(LS_KEYS.media);
  const existingIncome = getJson<LegacyIncome[]>(LS_KEYS.income);
  const existingAi = getJson<LegacyAiConfig>(LS_KEYS.ai);

  if (existingNotes?.length) {
    for (const n of existingNotes) {
      await dbService.add("notes", {
        text: n.tekst,
        category: n.kategoria || "Do uporządkowania",
        important: !!n.wazne,
      });
    }
    migrated.push(`notatki (${existingNotes.length})`);
  } else {
    skipped.push("notatki (brak danych)");
  }

  if (existingReceipts?.length) {
    for (const r of existingReceipts) {
      await dbService.add("receipts", {
        store: r.sklep,
        date: r.data,
        total: r.suma,
        category: r.kategoria,
        items: r.pozycje,
        description: r.opis,
        imageUrl: r.plikUrl,
        storagePath: r.storagePath,
      });
    }
    migrated.push(`paragony (${existingReceipts.length})`);
  } else {
    skipped.push("paragony (brak danych)");
  }

  if (existingDocuments?.length) {
    for (const d of existingDocuments) {
      await dbService.add("documents", {
        name: d.nazwa,
        type: d.typ,
        date: d.data,
        warrantyEnd: d.gwarancjaDo,
        description: d.opis,
        fileUrl: d.fileUrl,
        storagePath: d.storagePath,
      });
    }
    migrated.push(`dokumenty (${existingDocuments.length})`);
  } else {
    skipped.push("dokumenty (brak danych)");
  }

  if (existingMedia?.length) {
    for (const m of existingMedia) {
      await dbService.add("media", {
        type: m.mediaTyp,
        date: m.data,
        periodFrom: m.okresOd,
        periodTo: m.okresDo,
        amount: m.kwota,
        category: "Rachunki i media",
        description: m.opis,
        fileUrl: m.fileUrl,
        storagePath: m.storagePath,
      });
    }
    migrated.push(`media (${existingMedia.length})`);
  } else {
    skipped.push("media (brak danych)");
  }

  if (existingIncome?.length) {
    for (const inc of existingIncome) {
      await dbService.add("income", {
        source: inc.zrodlo,
        date: inc.data,
        amount: inc.kwota,
        category: inc.opis ? "Dodatkowe dochody" : "Wynagrodzenie",
        description: inc.opis,
      });
    }
    migrated.push(`przychody (${existingIncome.length})`);
  } else {
    skipped.push("przychody (brak danych)");
  }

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

  return { migrated, skipped };
}

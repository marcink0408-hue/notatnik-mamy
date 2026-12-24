// Notatnik Mamy – rejestr szablonów OCR (paragony po NIP sprzedawcy).
// Trwałe przechowywanie w Firebase Realtime Database pod ścieżką:
//   /notatnik/ocr/storeTemplates/{NIP}
// Nie zapisuje błędnych rozpoznań automatycznie – tylko dane zatwierdzone przez użytkownika.

import type { OcrStoreTemplate } from "@/lib/types";
import { dbService } from "@/lib/db";
import { COLLECTION_PATHS } from "@/lib/types";
import { getValueOnce } from "@/services/firebase/database";

const COLLECTION = COLLECTION_PATHS.ocrStoreTemplates;

function normalizeNip(nip: string | null | undefined): string | null {
  if (!nip) return null;
  const n = String(nip).replace(/[\s\-]/g, "").trim();
  return n || null;
}

export function nipToKey(nip: string): string {
  return normalizeNip(nip) || nip;
}

/** Pobiera wszystkie szablony (do widoku „Baza sprzedawców”). */
export async function getAllStoreTemplates(): Promise<OcrStoreTemplate[]> {
  try {
    const snap = await getValueOnce(COLLECTION);
    if (!snap) return [];
    const data = snap.val() ?? {};
    return Object.entries(data).map(([key, val]: any) => ({
      id: key,
      ...val,
    })) as OcrStoreTemplate[];
  } catch {
    return [];
  }
}

/** Pobiera szablon konkretnego sprzedawcy po NIP. */
export async function getStoreTemplateByNip(
  nip: string | null | undefined
): Promise<OcrStoreTemplate | null> {
  const key = nipToKey(nip || "");
  if (!key) return null;
  try {
    const rec = await dbService.getOnce<OcrStoreTemplate>("ocrStoreTemplates", key);
    return rec ?? null;
  } catch {
    return null;
  }
}

/** Zapisuje (tworzy lub aktualizuje) szablon po NIP. Nigdy nie nadpisuje błędami – dane muszą być zatwierdzone. */
export async function saveStoreTemplate(
  data: Partial<OcrStoreTemplate> & { nip: string }
): Promise<string | null> {
  const key = nipToKey(data.nip);
  const now = new Date().toISOString();
  const record: Partial<OcrStoreTemplate> = {
    id: key,
    nip: key,
    nazwa: data.nazwa || "Nieznany sprzedawca",
    układ: data.układ || "nieznany",
    kolumny: data.kolumny || {},
    regułyŁączeniaLinii: data.regułyŁączeniaLinii ?? [],
    regułyIlości: data.regułyIlości ?? [],
    regułyCen: data.regułyCen ?? [],
    regułyWartości: data.regułyWartości ?? [],
    regułySumy: data.regułySumy ?? [],
    oznaczeniaVAT: data.oznaczeniaVAT ?? [],
    aliasyProduktów: data.aliasyProduktów ?? {},
    korektyOcr: data.korektyOcr ?? {},
    dataUtworzenia: data.dataUtworzenia || now,
    dataOstatniejAktualizacji: now,
    liczbaDokumentów: data.liczbaDokumentów ?? 0,
  };
  try {
    const exists = await dbService.getOnce<OcrStoreTemplate>("ocrStoreTemplates", key);
    if (!exists) {
      await dbService.add("ocrStoreTemplates", record as any);
    } else {
      await dbService.set("ocrStoreTemplates", key, record as any);
    }
    return key;
  } catch {
    return null;
  }
}

/** Zwiększa licznik przetworzonych dokumentów dla danego NIP (tylko po zatwierdzeniu przez użytkownika). */
export async function incrementDocumentCount(nip: string | null | undefined): Promise<void> {
  const key = nipToKey(nip || "");
  if (!key) return;
  try {
    const exists = await dbService.getOnce<OcrStoreTemplate>("ocrStoreTemplates", key);
    if (!exists) return;
    await dbService.set("ocrStoreTemplates", key, {
      liczbaDokumentów: (exists.liczbaDokumentów || 0) + 1,
      dataOstatniejAktualizacji: new Date().toISOString(),
    });
  } catch {
    // nie blokuje głównego flow
  }
}

/** Usuwa szablon sprzedawcy po NIP. */
export async function deleteStoreTemplate(nip: string | null | undefined): Promise<void> {
  const key = nipToKey(nip || "");
  if (!key) return;
  await dbService.remove("ocrStoreTemplates", key);
}

/** Dodaje/aktualizuje alias produktu powiązany z NIP (rozpoznany OCR -> poprawiona nazwa). */
export async function addProductAliasForNip({
  nip,
  rozpoznanyTekst,
  poprawionaNazwa,
}: {
  nip: string;
  rozpoznanyTekst: string;
  poprawionaNazwa: string;
}): Promise<void> {
  const key = nipToKey(nip);
  const existing = await dbService.getOnce<OcrStoreTemplate>("ocrStoreTemplates", key);
  const aliasy = { ...(existing?.aliasyProduktów ?? {}), [rozpoznanyTekst]: poprawionaNazwa };
  if (existing) {
    await dbService.set("ocrStoreTemplates", key, {
      aliasyProduktów: aliasy,
      dataOstatniejAktualizacji: new Date().toISOString(),
    });
  } else {
    await dbService.add("ocrStoreTemplates", {
      id: key,
      nip: key,
      nazwa: "Nieznany sprzedawca",
      układ: "nieznany",
      kolumny: {},
      regułyŁączeniaLinii: [],
      regułyIlości: [],
      regułyCen: [],
      regułyWartości: [],
      regułySumy: [],
      oznaczeniaVAT: [],
      aliasyProduktów: aliasy,
      korektyOcr: {},
      dataUtworzenia: new Date().toISOString(),
      dataOstatniejAktualizacji: new Date().toISOString(),
      liczbaDokumentów: 0,
    } as any);
  }
}

/** Usuwa konkretny alias produktu z szablonu NIP. */
export async function removeProductAliasForNip(nip: string, rozpoznanyTekst: string): Promise<void> {
  const key = nipToKey(nip);
  const existing = await dbService.getOnce<OcrStoreTemplate>("ocrStoreTemplates", key);
  if (!existing) return;
  const aliasy = { ...(existing.aliasyProduktów ?? {}) };
  delete aliasy[rozpoznanyTekst];
  await dbService.set("ocrStoreTemplates", key, {
    aliasyProduktów: aliasy,
    dataOstatniejAktualizacji: new Date().toISOString(),
  });
}

/** Usuwa korektę OCR ze szablonu. */
export async function removeOcrCorrection(nip: string, blednyTekst: string): Promise<void> {
  const key = nipToKey(nip);
  const existing = await dbService.getOnce<OcrStoreTemplate>("ocrStoreTemplates", key);
  if (!existing) return;
  const korekty = { ...(existing.korektyOcr ?? {}) };
  delete korekty[blednyTekst];
  await dbService.set("ocrStoreTemplates", key, {
    korektyOcr: korekty,
    dataOstatniejAktualizacji: new Date().toISOString(),
  });
}

// Notatnik Mamy – mechanizm uczenia się korekt dla konkretnych sklepów (powiązane z NIP).
// Zapisuje ręczne poprawki użytkownika w Firebase RTDB (kolekcja "aliases") i stosuje je
// automatycznie przy kolejnych paragonach z tego samego sklepu (tego samego NIP-u).

import type { ProductAlias } from "../types";
import { dbService } from "../db";
import { COLLECTION_PATHS } from "../types";
import { createAlias, findAlias } from "../aliases";
import { getValueOnce } from "@/services/firebase/database";

/**
 * Pobiera zapisane aliasy dla danego NIP-u z bazy danych.
 */
export async function getCorrectionsByNip(nip: string | null | undefined): Promise<ProductAlias[]> {
  if (!nip) return [];
  try {
    const snap = await getValueOnce(`${COLLECTION_PATHS.aliases}`);
    if (!snap) return [];

    const data = snap.val() ?? {};
    const allAliases: ProductAlias[] = Object.entries(data).map(([key, val]: any) => ({
      id: key,
      ...val,
    }));

    const normalizedNip = nip.replace(/[\s\-]/g, "");
    return allAliases.filter((a) => {
      const aNip = (a.sprzedawca || "").replace(/[\s\-]/g, "");
      return aNip === normalizedNip || a.sprzedawca === nip;
    });
  } catch {
    return [];
  }
}

/**
 * Zapisuje nowy alias (poprawkę) powiązany z NIP-em sklepu.
 * Wywoływane dopiero po zatwierdzeniu paragonu przez użytkownika.
 */
export async function saveCorrection(
  nip: string | null,
  rozpoznanyTekst: string,
  poprawionaNazwa: string,
  kategoria: string
): Promise<string | null> {
  if (!nip) return null;

  const aliasData = createAlias(rozpoznanyTekst, poprawionaNazwa, kategoria, nip, false);
  try {
    const id = await dbService.add("aliases", aliasData as any);
    return id;
  } catch {
    return null;
  }
}

/**
 * Usuwa zapisany alias po ID.
 */
export async function deleteCorrection(id: string): Promise<void> {
  await dbService.remove("aliases", id);
}

/**
 * Pobiera wszystkie aliasy (do przeglądania i usuwania w UI).
 */
export async function getAllCorrections(): Promise<ProductAlias[]> {
  try {
    const snap = await getValueOnce(`${COLLECTION_PATHS.aliases}`);
    if (!snap) return [];

    const data = snap.val() ?? {};
    return Object.entries(data).map(([key, val]: any) => ({
      id: key,
      ...val,
    }));
  } catch {
    return [];
  }
}

/**
 * Stosuje zapisane korekty dla danego NIP-u na rozpoznanym tekście produktu.
 * Zwraca poprawioną nazwę jeśli znaleziono alias, oraz informację czy zastosowano automatycznie.
 */
export function applyStoredCorrections(
  rozpoznanyTekst: string,
  nip: string | null | undefined,
  allAliases: ProductAlias[]
): {
  poprawionaNazwa: string;
  zastosowano: boolean;
  kategoria: string;
} {
  if (!nip) {
    return { poprawionaNazwa: rozpoznanyTekst, zastosowano: false, kategoria: "Inne" };
  }

  const normalizedNip = nip.replace(/[\s\-]/g, "");
  const nipAliases = allAliases.filter((a) => {
    const aNip = (a.sprzedawca || "").replace(/[\s\-]/g, "");
    return aNip === normalizedNip || a.sprzedawca === nip;
  });

  const alias = findAlias(nipAliases, rozpoznanyTekst);
  if (alias) {
    return {
      poprawionaNazwa: alias.poprawionaNazwa,
      zastosowano: alias.zapamiętaneAutomatycznie !== false,
      kategoria: alias.kategoria,
    };
  }

  return { poprawionaNazwa: rozpoznanyTekst, zastosowano: false, kategoria: "Inne" };
}
// Notatnik Mamy – silnik reguł szablonów OCR sprzedawców (po NIP).
// Stosuje zapisane aliasy i korekty OCR na rozpoznawanych produktach,
// a po zatwierdzeniu dokumentu scalane są nowe, potwierdzone informacje z szablonem.

import type { OcrStoreTemplate } from "@/lib/types";
import { applyStoredCorrections, findAlias } from "@/lib/ocr/correctionDictionary";
import type { ProductAlias } from "@/lib/types";

/** Stosuje zapisane korekty/aliasy z szablonu na nazwę produktu. */
export function applyStoreTemplateToItem({
  nazwa,
  nip,
  template,
  allAliases,
}: {
  nazwa: string;
  nip: string | null | undefined;
  template: OcrStoreTemplate | null;
  allAliases: ProductAlias[];
}): {
  poprawionaNazwa: string;
  zastosowano: boolean;
  kategoria: string;
} {
  if (!nip || !template) {
    return { poprawionaNazwa: nazwa, zastosowano: false, kategoria: "Inne" };
  }

  // 1) Aliasy produktów ze szablonu (rozpoznany OCR -> poprawiona nazwa)
  const alias = Object.entries(template.aliasyProduktów ?? {}).find(([key]) =>
    key.toLowerCase() === nazwa.toLowerCase()
  );
  if (alias) {
    return {
      poprawionaNazwa: alias[1],
      zastosowano: true,
      kategoria: "Inne",
    };
  }

  // 2) Korekty OCR (np. "SM" -> "ŚW")
  const korekta = Object.entries(template.korektyOcr ?? {}).find(([key]) =>
    nazwa.toLowerCase().includes(key.toLowerCase())
  );
  if (korekta) {
    return {
      poprawionaNazwa: nazwa.replace(new RegExp(korekta[0], "gi"), korekta[1]),
      zastosowano: true,
      kategoria: "Inne",
    };
  }

  // 3) Globalne aliasy z correctionDictionary powiązane z NIP
  const applied = applyStoredCorrections(nazwa, nip, allAliases);
  if (applied.zastosowano) {
    return {
      poprawionaNazwa: applied.poprawionaNazwa,
      zastosowano: true,
      kategoria: applied.kategoria,
    };
  }

  return { poprawionaNazwa: nazwa, zastosowano: false, kategoria: "Inne" };
}

/** Scaluje zatwierdzone korekty użytkownika z szablonem (po zapisie dokumentu). */
export function mergeConfirmedCorrectionsIntoTemplate({
  template,
  rozpoznanyTekst,
  poprawionaNazwa,
  kategoria,
  korektyOcr,
}: {
  template: OcrStoreTemplate | null;
  rozpoznanyTekst: string;
  poprawionaNazwa: string;
  kategoria: string;
  korektyOcr?: Record<string, string>;
}): Partial<OcrStoreTemplate> {
  const aliasy = { ...(template?.aliasyProduktów ?? {}) };
  if (rozpoznanyTekst && poprawionaNazwa && rozpoznanyTekst !== poprawionaNazwa) {
    aliasy[rozpoznanyTekst] = poprawionaNazwa;
  }

  const korekty = { ...(template?.korektyOcr ?? {}), ...(korektyOcr ?? {}) };

  return {
    aliasyProduktów: aliasy,
    korektyOcr: korekty,
    dataOstatniejAktualizacji: new Date().toISOString(),
    liczbaDokumentów: (template?.liczbaDokumentów || 0) + 1,
  };
}

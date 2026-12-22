// Notatnik Mamy – profile sklepów z korektami OCR specyficznymi dla NIP.
// Korekty stosowane są wyłącznie dla przypisanego NIP-u (nie globalnie).

import type { StoreProfile } from "./receiptTypes";

// Profil startowy dla NIP 6481735183 (sklep "U Krzysia - Iwona Szadkowska")
export const STORE_PROFILES: StoreProfile[] = [
  {
    nip: "6481735183",
    nazwa: "U Krzysia - Iwona Szadkowska",
    korektyOcr: {
      "FILET PODWÓJNY SA": "FILET PODWÓJNY ŚW",
      "FILET PODWÖJNY SM": "FILET PODWÓJNY ŚW",
      "FILET PODWÖJNY ŚW": "FILET PODWÓJNY ŚW",
      "FILET PODWÓJNY SM": "FILET PODWÓJNY ŚW",
      "PODUDZIE Z KURCZAK": "PODUDZIE Z KURCZAKA",
      "SER ZE STOŁU": "SER ŻÓŁTY ZE STOŁU",
    },
    domyślnaKategoria: "Spożywcze",
  },
];

export function findStoreProfileByNip(nip: string | null | undefined): StoreProfile | null {
  if (!nip) return null;
  const normalizedNip = nip.replace(/[\s\-]/g, "");
  for (const profile of STORE_PROFILES) {
    const profileNip = profile.nip.replace(/[\s\-]/g, "");
    if (profileNip === normalizedNip) return profile;
  }
  return null;
}

export function applyStoreCorrections(
  text: string,
  nip: string | null | undefined
): { correctedText: string; applied: boolean } {
  const profile = findStoreProfileByNip(nip);
  if (!profile) return { correctedText: text, applied: false };

  let corrected = text;
  let applied = false;
  for (const [błędny, poprawny] of Object.entries(profile.korektyOcr)) {
    if (corrected.includes(błędny)) {
      corrected = corrected.replace(new RegExp(błędny.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"), poprawny);
      applied = true;
    }
  }
  return { correctedText: corrected, applied };
}
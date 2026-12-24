// Notatnik Mamy – startowe szablony OCR sprzedawców (przykładowe).
// NIP 6481735183 – „U Krzyszui” (paragon kontrolny z zadania).
// Szablon ten jest wzorcem reguł, NIE danymi wpisanymi na stałe dla przyszłych paragonów.

import type { OcrStoreTemplate } from "@/lib/types";

const NOW = new Date().toISOString();

export const DEFAULT_STORE_TEMPLATES: OcrStoreTemplate[] = [
  {
    id: "6481735183",
    nip: "6481735183",
    nazwa: "U Krzyszui",
    układ: "jednokolumnowy",
    kolumny: {
      nazwa: 0,
      ilość: 1,
      jednostka: 2,
      cena: 3,
      wartość: 4,
    },
    regułyŁączeniaLinii: [
      "połącz wiersz z poprzednim, jeśli nie zaczyna się od litery lub cyfry",
    ],
    regułyIlości: [
      "ilość to liczba bezpośrednio po nazwie produktu lub przed znakiem *",
      "akceptuj ułamkowe ilości (np. 1,485 kg) z przecinkiem lub kropką",
    ],
    regułyCen: [
      "cena jednostkowa znajduje się między znakiem * a znakiem =",
      "akceptuj separator dziesiętny przecinek lub kropkę",
    ],
    regułyWartości: [
      "wartość pozycji to liczba po znaku = (np. 28,40)",
      "ostatnia liczba w wierszu produktu to wartość pozycji",
    ],
    regułySumy: [
      "RAZEM / SUMA / DO ZAPŁATY / RAZEM DO ZAPŁATY to końcowa kwota paragonu",
      "nie traktuj sumy jako kolejnej pozycji produktu",
    ],
    oznaczeniaVAT: ["VAT 23%", "VAT 8%", "VAT 5%", "podatek VAT"],
    aliasyProduktów: {
      // Przykład: OCR odczytał "FILET PODWÓJNY SM", użytkownik poprawił na "FILET PODWÓJNY ŚW".
      // Ten alias jest przypisany wyłącznie do NIP 6481735183, nie globalnie.
      "FILET PODWÓJNY SM": "FILET PODWÓJNY ŚW",
    },
    korektyOcr: {
      "SM": "ŚW",
    },
    dataUtworzenia: NOW,
    dataOstatniejAktualizacji: NOW,
    liczbaDokumentów: 0,
  },
];

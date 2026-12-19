// Notatnik Mamy – walidacja (validation.ts).
// Jedna wspólna walidacja używana we wszystkich widokach.
// Nigdy nie wstawia automatycznie dzisiejszej daty ani zgadniętej kwoty.

import type { DocumentType, FieldValidation } from "./types";

export const REQUIRED_BY_TYPE: Record<DocumentType, string[]> = {
  "Paragon sklepowy": ["sprzedawca", "data", "kwota"],
  "Faktura/rachunek": ["nazwa", "data", "kwota"],
  "Pasek wypłaty": ["nazwa", "data", "kwota"],
  "Gwarancja/dowód zakupu": ["nazwa", "dataZakupu"],
  Umowa: ["nazwa", "dataKońca"],
  "Kredyt/harmonogram rat": ["nazwa", "kwotaRaty", "liczbaRat"],
  "Zakup internetowy": ["nazwa", "data", "kwota"],
};

export type ValidationResult = {
  poprawne: boolean;
  pola: FieldValidation[];
  brakujące: string[];
  komunikat: string;
};

export function validateDocument(
  typ: DocumentType,
  values: Record<string, any>
): ValidationResult {
  const wymagane = REQUIRED_BY_TYPE[typ] || [];
  const pola: FieldValidation[] = [];
  const brakujące: string[] = [];

  for (const pole of wymagane) {
    const v = values[pole];
    const puste = v === "" || v === null || v === undefined || (typeof v === "number" && !v);
    pola.push({
      pole,
      poprawne: !puste,
      wymagaUzupełnienia: puste,
      komunikat: puste ? `Pole "${pole}" jest wymagane` : undefined,
    });
    if (puste) brakujące.push(pole);
  }

  const poprawne = brakujące.length === 0;
  const komunikat = poprawne
    ? "Wszystkie wymagane pola uzupełnione."
    : `Uzupełnij wymagane pola: ${brakujące.join(", ")}.`;

  return { poprawne, pola, brakujące, komunikat };
}

export function validateField(pole: string, value: any, wymagane: boolean): FieldValidation {
  const puste = value === "" || value === null || value === undefined || (typeof value === "number" && !value);
  return {
    pole,
    poprawne: !wymagane || !puste,
    wymagaUzupełnienia: wymagane && puste,
    komunikat: wymagane && puste ? `Pole "${pole}" jest wymagane` : undefined,
  };
}

// Etykiety pól po polsku
export const FIELD_LABELS: Record<string, string> = {
  sprzedawca: "sprzedawcę",
  data: "datę",
  dataZakupu: "datę zakupu",
  kwota: "kwotę",
  nazwa: "nazwę",
  nazwaRaty: "kwotę raty",
  liczbaRat: "liczbę rat",
  dataKońca: "datę końca umowy",
  produkt: "nazwę produktu",
  sklep: "sklep",
  okresMiesięcy: "okres gwarancji (miesiące)",
};
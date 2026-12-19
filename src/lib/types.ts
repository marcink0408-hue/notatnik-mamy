// Notatnik Mamy – znormalizowany model danych (jedno źródło prawdy).
// Wszystkie encje posiadają pola createdAt i updatedAt (ISO), ustawiane automatycznie przez db.ts.

export type Direction = "wydatek" | "przychód";
export type TransactionStatus = "potwierdzony" | "do_uzupelnienia";
export type Channel = "stacjonarny" | "internet";

export type DocumentType =
  | "Paragon sklepowy"
  | "Faktura/rachunek"
  | "Pasek wypłaty"
  | "Gwarancja/dowód zakupu"
  | "Umowa"
  | "Kredyt/harmonogram rat"
  | "Zakup internetowy";

export type BillPeriod = "miesiąc" | "kwartał" | "rok";

export type ObligationType = "umowa" | "kredyt";
export type InstallmentStatus = "oczekuje" | "zapłacona" | "zaległa";

export type ChangelogAction = "utworzono" | "zaktualizowano" | "usunieto";

export interface BaseEntity {
  id: string;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}

// ---------- Transakcja ----------
export interface Transaction extends BaseEntity {
  data: string; // ISO YYYY-MM-DD
  kwota: number;
  kierunek: Direction;
  kategoria: string;
  sprzedawca?: string;
  kanal: Channel;
  status: TransactionStatus;
  documentId?: string;
  obligationId?: string;
  templateId?: string;
  opis?: string;
}

// ---------- Dokument ----------
export interface Document extends BaseEntity {
  typ: DocumentType;
  nazwaPliku: string;
  rok: number;
  miesiąc: number;
  sprzedawca?: string;
  kategoria?: string;
  polaRozpoznane: Record<string, any>;
  ocrConfidence?: number; // 0-100
}

// ---------- Pozycja paragonu ----------
export interface ReceiptItem extends BaseEntity {
  nazwa: string;
  ilość: number;
  cena: number;
  kategoria: string;
  transactionId: string;
}

// ---------- Szablon cykliczny (rachunki) ----------
export interface RecurringTemplate extends BaseEntity {
  nazwa: string;
  kwota: number;
  okres: BillPeriod;
  dzieńPłatności: number; // 1-31
  kategoria?: string;
  sprzedawca?: string;
  aktywny: boolean;
}

// ---------- Zobowiązanie (umowa / kredyt) ----------
export interface Installment extends BaseEntity {
  numer: number;
  kwota: number;
  data: string; // ISO YYYY-MM-DD
  status: InstallmentStatus;
  powiązanaTransakcjaId?: string;
  zapłaconoW?: string; // ISO
}

export interface Obligation extends BaseEntity {
  nazwa: string;
  typ: ObligationType;
  kwotaRaty: number;
  liczbaRat: number;
  pozostałeRat: number;
  dataKońca: string; // ISO YYYY-MM-DD
  saldo: number;
  harmonogram: Installment[];
}

// ---------- Gwarancja ----------
export interface Warranty extends BaseEntity {
  produkt: string;
  sklep: string;
  dataZakupu: string; // ISO YYYY-MM-DD
  okresMiesięcy: number;
  dataWygaśnięcia: string; // ISO, liczona automatycznie
  documentId?: string;
}

// ---------- Migawka budżetu ----------
export interface BudgetSnapshot extends BaseEntity {
  miesiąc: string; // YYYY-MM
  czasPrzeliczenia: string; // ISO
  prognozowanePrzychody: number;
  wydatkiCykliczne: number;
  raty: number;
  rachunki: number;
  pozostałyBudżet: number;
  liczbaPominiętych: number;
}

// ---------- Alias produktu (korekta OCR) ----------
export interface ProductAlias extends BaseEntity {
  rozpoznanyTekst: string; // znormalizowany tekst OCR
  poprawionaNazwa: string;
  kategoria: string;
  sprzedawca?: string;
  zapamiętaneAutomatycznie: boolean;
}

// ---------- Dziennik zmian ----------
export interface ChangelogEntry extends BaseEntity {
  rekordId: string;
  typ: "transaction" | "document" | "receiptItem" | "template" | "obligation" | "warranty" | "alias" | "budgetSnapshot";
  akcja: ChangelogAction;
  czas: string; // ISO
  opis: string;
}

// ---------- Kolekcje ----------
export type EntityKind =
  | "transactions"
  | "documents"
  | "receiptItems"
  | "templates"
  | "obligations"
  | "warranties"
  | "aliases"
  | "budgetSnapshots"
  | "changelog";

export interface StoredEntity extends BaseEntity {
  _kind?: EntityKind;
}

// Wynik walidacji pola
export interface FieldValidation {
  pole: string;
  poprawne: boolean;
  komunikat?: string;
  wymagaUzupełnienia: boolean;
}

// Wynik parsowania dokumentu
export interface ParsedDocument {
  typ: DocumentType;
  pola: Record<string, any>;
  pewność: Record<string, "wysoka" | "średnia" | "niska">;
  wymagająUwagi: string[];
  surowyTekst?: string;
}

// Firebase path helpers
export const COLLECTION_PATHS: Record<EntityKind, string> = {
  transactions: "/notatnik/transactions",
  documents: "/notatnik/documents",
  receiptItems: "/notatnik/receiptItems",
  templates: "/notatnik/templates",
  obligations: "/notatnik/obligations",
  warranties: "/notatnik/warranties",
  aliases: "/notatnik/aliases",
  budgetSnapshots: "/notatnik/budgetSnapshots",
  changelog: "/notatnik/changelog",
};
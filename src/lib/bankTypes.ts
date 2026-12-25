// Notatnik Mamy – typy dla modułu bankowego (zestawienia z CSV)
// Rozszerza istniejący model Transaction o metadane bankowe.

export type BankCategory =
  | "Wypłata"
  | "Wpływy inne"
  | "Smart Saver"
  | "Transfer własny"
  | "Transfer rodzinny"
  | "Transfer bankowy"
  | "Spłata karty"
  | "Inwestycje (XTB)"
  | "Emerytura"
  | "Zakupy online"
  | "Zakupy spożywcze"
  | "Drogeria / Zdrowie"
  | "Transport"
  | "Jedzenie na mieście"
  | "Dom / Ubrania / Zwierzęta"
  | "RTV / AGD / Elektryka"
  | "Opłaty / Prawo"
  | "Gotówka"
  | "Media / Abonament"
  | "Czynsz / Gmina"
  | "Zwierzęta"
  | "Używki"
  | "Instytucje / transport"
  | "Pozostałe"
  | "Inne"
  | "Do weryfikacji"
  | "Bank / Opłaty";

export interface BankTransaction {
  // Pola zgodne z istniejącym modelem Transaction (Notatnik Mamy)
  id?: string; // identyfikator rekordu (dodawany przez Firebase lub subskrypcję)
  data: string; // ISO YYYY-MM-DD
  kwota: number; // dodatnia = wpływ, ujemna = wydatek
  kierunek: "wydatek" | "przychód";
  kategoria: string;
  sprzedawca?: string; // kanoniczny kontrahent
  kanal: "stacjonarny" | "internet";
  status: "potwierdzony" | "do_uzupelnienia";
  opis?: string;

  // Opcjonalne metadane bankowe (nie nadpisują istniejących pól)
  bank?: string; // nazwa banku/źródła (dodawana przez subskrypcję bankData)
  bankSource?: string; // nazwa pliku źródłowego
  importId?: string; // identyfikator sesji importu
  originalTxId?: string; // oryginalny identyfikator transakcji z CSV
  signature?: string; // sygnatura deduplikacji
  contractorRaw?: string; // surowa nazwa kontrahenta
  contractorCanon?: string; // kanoniczna nazwa kontrahenta
  originalTitle?: string; // oryginalny tytuł
  appliedRule?: string; // nazwa zastosowanej reguły
  isSmartSaver?: boolean;
  familyPerson?: string; // dla transferów rodzinnych
  mapped?: boolean; // czy zaklasyfikowano przez regułę
  dateISO?: string; // dodatkowe pole z danych Firebase
  date?: string; // dodatkowe pole z danych Firebase
  amount?: number; // dodatkowe pole z danych Firebase (kwota z sign)
  finalCategory?: string; // dodatkowe pole z danych Firebase
  category?: string; // dodatkowe pole z danych Firebase
  contractor?: string; // dodatkowe pole z danych Firebase
  title?: string; // dodatkowe pole z danych Firebase
  createdAt?: string; // dodatkowe pole z danych Firebase
  updatedAt?: string; // dodatkowe pole z danych Firebase
  source?: string; // dodatkowe pole z danych Firebase
}

export interface BankRule {
  id: string;
  pattern: string; // surowa nazwa kontrahenta (klucz PERMANENT_RULES)
  category: BankCategory;
  source: "default" | "user"; // domyślna lub dodana przez użytkownika
  createdAt: string;
  updatedAt: string;
}

export interface PatternRule {
  id: string;
  cat: BankCategory;
  patterns: string[];
  source: "default" | "user";
  createdAt: string;
  updatedAt: string;
}

export interface ContractorEntry {
  name: string; // kanoniczna nazwa
  rawVariants: string[]; // warianty nazw surowych
  category: BankCategory;
  count: number;
  sum: number;
  directions: { in: number; out: number };
}

export interface ImportResult {
  newTransactions: number;
  duplicates: number;
  skipped: number;
  files: string[];
  transactions: BankTransaction[];
  encoding: string;
  noDateCount: number;
}

export type BankView = "dashboard" | "family" | "audit" | "rules";
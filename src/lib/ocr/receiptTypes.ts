// Notatnik Mamy – typy dla systemu OCR.space i parsowania paragonów.

export interface OcrWord {
  WordText: string;
  Left: number;
  Top: number;
  Width: number;
  Height: number;
}

export interface OcrLine {
  Words: OcrWord[];
}

export interface OcrOverlay {
  Lines: OcrLine[];
}

export interface OcrParsedResult {
  ParsedText: string;
  ErrorMessage?: string;
  ErrorCodes?: string[];
  FileParseExitCode?: number;
  ParserErrorMessage?: string;
  Overlay?: OcrOverlay;
  Page?: number;
  Orientation?: number;
}

export interface OcrSpaceResponse {
  ParsedResults: OcrParsedResult[];
  OCRExitCode: number;
  IsErroredOnProcessing: boolean;
  ErrorMessage?: string[];
  ErrorDetails?: string;
  ProcessingTimeInMilliseconds?: number;
}

export interface ReceiptItemOcr {
  nazwa: string;
  ilość: number;
  jednostka: string | null; // np. "kg", "szt", "l", "ml"
  cena: number;
  wartość: number;
  surowyWiersz: string;
  surowyTekstOcr: string; // oryginalny odczyt OCR do wglądu
  skorygowana: boolean; // czy wartość została skorygowana automatycznie
  korektaWartość?: number; // wyliczona propozycja korekty
  needsReview: boolean;
  pewność: "wysoka" | "średnia" | "niska";
  kategoria: string;
}

export interface ReceiptHeaderOcr {
  sklep: string;
  nip: string | null;
  data: string | null;
  numerDokumentu: string | null;
  suma: number | null;
  metodaPłatności: string | null;
}

export interface ReceiptOcrResult {
  header: ReceiptHeaderOcr;
  items: ReceiptItemOcr[];
  rawText: string;
  needsReview: string[];
  checks: Array<{ ok: boolean; message: string }>;
  sumaPozycji: number;
  sumaParagonu: number | null;
  różnicaSuma: number | null;
  storeProfileMatched: boolean;
  nipMatched: string | null;
}

export interface StoreProfile {
  nip: string;
  nazwa: string;
  korektyOcr: Record<string, string>; // blednyOcr -> poprawnaNazwa
  domyślnaKategoria?: string;
}

export interface CorrectionAlias {
  nip: string;
  rozpoznanyTekst: string;
  poprawionaNazwa: string;
  kategoria: string;
  zapamiętaneAutomatycznie: boolean;
  createdAt: string;
}
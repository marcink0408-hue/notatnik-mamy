// Notatnik Mamy – parser paragonu sklepowego (parsers/receipt.ts).
// Używa zaawansowanego parsera z receiptParser.ts z zachowaniem kompatybilności ze starym formatem ParserResult.

import type { DocumentType } from "../../types";
import { ParserResult } from "./base";
import { parseReceiptDocumentToParserResult } from "./receiptParser";

export interface ReceiptItemParsed {
  nazwa: string;
  ilość: number;
  cena: number;
  wartość: number;
  kategoria: string;
  pewność: "wysoka" | "średnia" | "niska";
}

export function parseReceiptDocument(text: string): ParserResult {
  return parseReceiptDocumentToParserResult(text);
}
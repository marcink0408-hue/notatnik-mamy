// Parser faktur i rachunków – obsługuje także faktury za media z tekstem PDF spłaszczonym do jednego wiersza.
import type { DocumentType } from "../../types";
import { ParserResult, ParsedField, pole, dataZTekstu, nipZTekstu } from "./base";

function amount(value: string | null | undefined): number | null {
  if (!value) return null;
  const n = Number(value.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
function field(value: any): ParsedField {
  return pole(value ?? null, false);
}
function firstMatch(text: string, patterns: RegExp[]): string | null {
  for (const re of patterns) {
    const m = text.match(re);
    if (m?.[1]) return m[1].trim();
  }
  return null;
}
function isoDate(value: string | null): string | null {
  if (!value) return null;
  const m = value.match(/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{2,4})$/);
  if (!m) return value;
  const year = m[3].length === 2 ? Number(m[3]) + 2000 : Number(m[3]);
  return `${year}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`;
}
function getDate(text: string, label: string): string | null {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const raw = firstMatch(text, [new RegExp(escaped + "[^\\d]{0,50}(\\d{1,2}[.\\/-]\\d{1,2}[.\\/-]\\d{2,4})", "i")]);
  return isoDate(raw);
}

function parseUtilityItems(text: string): any[] {
  const labels = [
    { re: /opłata abonamentowa/i, name: "Opłata abonamentowa", unit: "mc" },
    { re: /paliwo gazowe/i, name: "Paliwo gazowe", unit: "kWh" },
    { re: /dystrybucyjna stała/i, name: "Dystrybucyjna stała", unit: "mc" },
    { re: /dystrybucyjna zmienna/i, name: "Dystrybucyjna zmienna", unit: "kWh" },
  ];

  // Odczyt wyłącznie z tabeli rozliczenia punktu poboru. Nazwy na stronie
  // objaśniającej i w stopce nie mogą zastępować wierszy tabeli.
  const tableStartMatch = /rozliczenie punktu poboru/i.exec(text);
  const tableStart = tableStartMatch ? tableStartMatch.index + tableStartMatch[0].length : 0;
  const summaryMatch = /a\.\s*razem\s+sprzedaż/i.exec(text.slice(tableStart));
  const tableEnd = summaryMatch ? tableStart + summaryMatch.index : Math.min(text.length, tableStart + 5000);
  const table = text.slice(tableStart, tableEnd);

  const positions = labels.map((item) => {
    const re = new RegExp(item.re.source, "ig");
    const match = re.exec(table);
    return match ? match.index : -1;
  });

  const found: any[] = [];
  for (let i = 0; i < labels.length; i++) {
    const start = positions[i];
    if (start < 0) continue;
    const nextPositions = positions.filter((position) => position > start);
    const end = nextPositions.length ? Math.min(...nextPositions) : table.length;
    const segment = table.slice(start, end);
    const valueMatch = segment.match(/(\d+[.,]\d{3,6})\s*(?:23(?:[.,]0)?\s*%?)\s*(\d+[.,]\d{2})/);
    if (!valueMatch) continue;

    const unitPrice = amount(valueMatch[1]);
    const lineTotal = amount(valueMatch[2]);
    if (unitPrice == null || lineTotal == null) continue;

    const beforePrice = segment.slice(0, valueMatch.index ?? 0);
    const quantityMatches = [...beforePrice.matchAll(/(\d+(?:[.,]\d+)?)\s*(kWh|mc|m3|m³)/ig)];
    const quantityMatch = quantityMatches[quantityMatches.length - 1];
    const quantity = quantityMatch ? (amount(quantityMatch[1]) ?? 1) : 1;

    found.push({
      nazwa: labels[i].name,
      ilość: quantity,
      jednostka: labels[i].unit,
      cena: unitPrice,
      wartość: lineTotal,
      kategoria: "Rachunki i media",
      pewność: "wysoka",
      surowyWiersz: segment.trim(),
      needsReview: false,
    });
  }
  return found;
}
export function parseInvoiceDocument(input: string): ParserResult {
  const text = (input || "").replace(/\u00a0/g, " ").replace(/[\t ]+/g, " ");
  const pola: Record<string, ParsedField> = {};
  const wymagająUwagi: string[] = [];
  const pageSources: Record<string, number> = {};

  const supplier = firstMatch(text, [
    /sprzedawca\s+((?:myORLEN|ORLEN)\s+sp\.\s*z\s*o\.o\.)/i,
    /sprzedawca\s+((?:myORLEN|ORLEN)[^\n]{2,140}?)(?=\s+NIP\s*:|\s+NIP\b)/i,
    /wystawca\s+([^\n]{2,100}?)(?=\s+sprzedawca\b)/i,
  ]) || firstMatch(text, [/(myORLEN\s+sp\.\s*z\s*o\.o\.)/i]) || null;
  pola.dostawca = field(supplier);
  pola.sprzedawca = field(supplier);
  if (!supplier) wymagająUwagi.push("sprzedawcę");

  pola.nip = nipZTekstu(text);
  if (!pola.nip.value) wymagająUwagi.push("NIP sprzedawcy");

  const invoiceNo = firstMatch(text, [
    /faktura\s*(?:vat)?\s*nr\s*([A-Z0-9][A-Z0-9\/-]{5,})/i,
    /numer\s+faktury\s*[:#]?\s*([A-Z0-9][A-Z0-9\/-]{5,})/i,
  ]);
  pola.numerDokumentu = field(invoiceNo);
  pola.numerFaktury = field(invoiceNo);
  if (!invoiceNo) wymagająUwagi.push("numer faktury");

  const issueDate = getDate(text, "z dnia") || getDate(text, "data wystawienia");
  const saleDate = getDate(text, "data sprzedaży");
  pola.data = field(issueDate || saleDate);
  pola.dataWystawienia = field(issueDate || saleDate);
  pola.dataSprzedazy = field(saleDate || issueDate);
  const dueDate = getDate(text, "termin płatności");
  pola.terminPłatności = field(dueDate);

  // Wiersz podsumowania VAT zawiera kolejno netto, VAT i brutto.
  const summaryFixed = text.match(/sprzedaż\s+ogółem\s+(\d+[.,]\d{2})\s+(\d+[.,]\d{2})\s+(\d+[.,]\d{2})/i);
  let netto = summaryFixed ? amount(summaryFixed[1]) : null;
  let vat = summaryFixed ? amount(summaryFixed[2]) : null;
  let brutto = summaryFixed ? amount(summaryFixed[3]) : null;

  if (netto == null) {
    const m = text.match(/razem\s+sprzedaż[^\d]{0,100}(\d+[.,]\d{2})/i);
    netto = m ? amount(m[1]) : null;
  }
  if (brutto == null) {
    const m = firstMatch(text, [
      /łącznie\s+do\s+zapłaty\s*:?\s*(\d+[.,]\d{2})/i,
      /do\s+zapłaty\s*:?\s*(\d+[.,]\d{2})/i,
      /wartość\s+do\s+zapłaty\s*:?\s*(\d+[.,]\d{2})/i,
    ]);
    brutto = amount(m);
  }
  if (vat == null && netto != null && brutto != null) vat = Math.round((brutto - netto) * 100) / 100;

  const dueAmountText = firstMatch(text, [
    /pozostało\s+do\s+zapłaty\s*:?\s*(\d+[.,]\d{2})/i,
    /do\s+zapłaty\s*:?\s*(\d+[.,]\d{2})/i,
    /łącznie\s+do\s+zapłaty\s*:?\s*(\d+[.,]\d{2})/i,
  ]);
  const dueAmount = amount(dueAmountText) ?? brutto;

  pola.netto = field(netto);
  pola.vat = field(vat);
  pola.brutto = field(brutto);
  pola.kwota = field(brutto);
  pola.pozostaleDoZaplaty = field(dueAmount);

  const items = parseUtilityItems(text);
  pola.items = field(items);
  pola.sumaPozycjiNetto = field(items.length ? Math.round(items.reduce((s, x) => s + x.wartość, 0) * 100) / 100 : null);

  if (!supplier || !issueDate || brutto == null) wymagająUwagi.push("sprzedawcę, datę lub kwotę");
  if (netto == null || vat == null) wymagająUwagi.push("kwoty netto lub VAT");
  if (!dueDate) wymagająUwagi.push("termin płatności");

  return {
    typ: "Faktura/rachunek" as DocumentType,
    pola,
    wymagająUwagi: [...new Set(wymagająUwagi)],
    surowyTekst: input,
    pageSources,
  };
}

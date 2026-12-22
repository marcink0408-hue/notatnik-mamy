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
  const found: any[] = [];
  for (const item of labels) {
    const globalPattern = new RegExp(item.re.source, "ig");
    let match: RegExpExecArray | null = null;
    let candidate: RegExpExecArray | null;
    while ((candidate = globalPattern.exec(text)) !== null) match = candidate;
    if (!match) continue;
    const start = match.index + match[0].length;
    const nextPositions = labels.map(x => {
      const pattern = new RegExp(x.re.source, "ig");
      let nextMatch: RegExpExecArray | null = null;
      let current: RegExpExecArray | null;
      while ((current = pattern.exec(text)) !== null) {
        if (current.index > match!.index && (nextMatch === null || current.index < nextMatch.index)) nextMatch = current;
      }
      return nextMatch ? nextMatch.index : Infinity;
    });
    const next = Math.min(...nextPositions);
    const segment = text.slice(start, Math.min(next, start + 500));
    const unitPriceRate = segment.match(/(\d+[.,]\d{3,6})\s+23\s+(\d+[.,]\d{2})/);
    if (!unitPriceRate) continue;
    const unitPrice = amount(unitPriceRate[1]);
    const lineTotal = amount(unitPriceRate[2]);
    let quantity = 1;
    const qtyMatch = segment.match(/(\d+(?:[.,]\d+)?)\s*(?:kWh|mc|m3|m³)/i);
    if (qtyMatch) quantity = amount(qtyMatch[1]) ?? 1;
    if (lineTotal == null || unitPrice == null) continue;
    found.push({
      nazwa: item.name, ilość: quantity, jednostka: item.unit,
      cena: unitPrice, wartość: lineTotal, kategoria: "Rachunki i media",
      pewność: "średnia", surowyWiersz: segment.trim(), needsReview: false,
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
    /(?:^|\s)sprzedawca\s+((?:myORLEN|ORLEN)\s+sp\.\s*z\s*o\.o\.)/i,
    /(?:^|\s)sprzedawca\s+((?:myORLEN|ORLEN)[^\n]{2,100}?)(?=\s+NIP\s*:|\s+NIP\b)/i,
    /wystawca\s+([^\n]{2,100}?)(?=\s+sprzedawca\b)/i,
  ]) || null;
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

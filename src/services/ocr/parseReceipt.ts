import {
  parseAmountPL,
  parseDateToISO,
  parseTime,
  findDatesISO,
  findAmountsPL,
} from "@/utils/format";

export interface ReceiptItem {
  name: string;
  quantity?: number;
  unitPrice?: number;
  lineTotal?: number;
  vatRate?: string;
  needsReview: boolean;
}

export interface ReceiptOcrResult {
  store?: string;
  address?: string;
  nip?: string;
  documentNumber?: string;
  cashRegister?: string;
  cashier?: string;
  fiscalNumber?: string;
  date?: string; // ISO YYYY-MM-DD
  time?: string;
  items: ReceiptItem[];
  total?: number;
  subtotal?: number;
  vatTotal?: number;
  vatRate?: string;
  paymentMethod?: string;
  needsReview: string[]; // pola wymagające recenzji użytkownika
  checks: Array<{ ok: boolean; message: string }>;
  rawText: string;
}

function cleanLine(line: string): string {
  return line
    .replace(/[:;|•·,;]+$/, "")
    .replace(/^[^\wąćęłńóśźżĄĆĘŁŃÓŚŹŻ]+/, "")
    .trim();
}

function normDigits(s: string): string {
  return s.replace(/[\s\-/\\]/g, "");
}

function toAmount(token: string): number | null {
  return parseAmountPL(token);
}

export function parseReceipt(text: string): ReceiptOcrResult {
  const needsReview: string[] = [];
  const checks: Array<{ ok: boolean; message: string }> = [];
  const rawText = text || "";

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  // ---------- Sprzedawca (pierwsza linia) ----------
  let store: string | undefined;
  let address: string | undefined;
  for (let i = 0; i < Math.min(4, lines.length); i++) {
    const line = lines[i];
    if (/nip|doc|nr |data|suma|razem|zapł|total|kwota/i.test(line)) continue;
    if (/^ul\.|^al\.|^pl\.|^\d{2}-\d{3}/.test(line)) {
      address = cleanLine(line);
      continue;
    }
    if (!store && line.length > 1 && line.length < 60) {
      store = cleanLine(line);
    }
  }

  // ---------- NIP ----------
  const nipLineIdx = lines.findIndex((l) => /nip/i.test(l));
  let nip: string | undefined;
  if (nipLineIdx >= 0) {
    const m = lines[nipLineIdx].match(/(\d{2}[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}|\d{10})/);
    if (m) nip = normDigits(m[1]);
  }
  if (!nip) {
    const m = rawText.match(/\b(\d{3}[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2})\b/);
    if (m) nip = normDigits(m[1]);
  }
  if (nip && nip.length !== 10) {
    needsReview.push("NIP");
  }

  // ---------- Numer dokumentu (oddzielony od kasy/kasjera) ----------
  let documentNumber: string | undefined;
  let cashRegister: string | undefined;
  let cashier: string | undefined;
  let fiscalNumber: string | undefined;

  for (const line of lines) {
    const low = line.toLowerCase();
    if (/kasy\s*(fiskalnej)?|fiskalny/i.test(low)) {
      const m = line.match(/([A-Z0-9][A-Z0-9\s\-]{3,})$/);
      if (m) fiscalNumber = m[1].trim();
      continue;
    }
    if (/kasjer/i.test(low) || /kasa[\s\/]?kasjer/i.test(low)) {
      const m = line.match(/(\d{2,6}[\s\/\-]\d{2,6})/);
      if (m) cashRegister = m[1];
      const mc = line.match(/#(\d+)/);
      if (mc) cashier = mc[1];
      continue;
    }
    if (/kasa/i.test(low) && !documentNumber) {
      const m = line.match(/kasa\D{0,5}(\d{2,6})/i);
      if (m) cashRegister = m[1];
      continue;
    }
    if ((/nr\s*(dokumentu|paragonu|faktury|rachunku)?/i.test(low) || /numer\s*dokumentu/i.test(low)) && !documentNumber) {
      const rest = line.replace(/nr\s*(dokumentu|paragonu|faktury|rachunku)?/i, "").replace(/numer\s*dokumentu/i, "").replace(/^[:.\-#\s]+/, "");
      const m = rest.match(/([A-Z0-9]{3,}[\/\-]?[A-Z0-9\-]{3,})/);
      if (m && !/kasa|kasjer|fiskal/i.test(rest)) documentNumber = m[1];
    }
  }

  // ---------- Data i godzina ----------
  let date: string | undefined;
  let time: string | undefined;
  const dateLineIdx = lines.findIndex((l) => /data/i.test(l));
  if (dateLineIdx >= 0) {
    const line = lines[dateLineIdx];
    const dm = line.match(/(\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})/);
    if (dm) date = parseDateToISO(dm[1]);
    const tm = line.match(/(\d{1,2}:\d{2})/);
    if (tm) time = parseTime(tm[1]);
  }
  if (!date) {
    const dates = findDatesISO(rawText);
    if (dates.length) date = dates[0];
  }
  if (!time) {
    const tm = rawText.match(/(\d{1,2}:\d{2})/);
    if (tm) time = parseTime(tm[1]);
  }
  if (!date) needsReview.push("datę");

  // ---------- Pozycje ----------
  const itemRe =
    /^(?<name>.+?)\s+(?<qty>\d+[.,]\d+|\d+)\s*[×x\*]\s*(?<price>\d+[.,]\d{1,4})\s*(?:zł|pln)?\s*=\s*(?<total>\d+[.,]\d{1,4})\s*(?:zł|pln)?\s*$/i;
  const items: ReceiptItem[] = [];

  for (const line of lines) {
    const low = line.toLowerCase();
    if (/razem|suma|do zapł|do zapłac|total|należn|podatek|vat|gotów|karta|nip|data|nr /i.test(low)) continue;
    const m = line.match(itemRe);
    if (!m) continue;
    const name = cleanLine(m.groups!.name);
    if (!name || name.length < 2) continue;
    const qty = toAmount(m.groups!.qty);
    const price = toAmount(m.groups!.price);
    const total = toAmount(m.groups!.total);
    if (!qty || !price || !total) continue;
    const needsItemReview = Math.abs(qty * price - total) > Math.max(0.01, total * 0.05);
    items.push({ name, quantity: qty, unitPrice: price, lineTotal: total, needsReview: needsItemReview });
    if (needsItemReview) needsReview.push(`pozycja "${name}"`);
  }

  // ---------- Suma ----------
  let total: number | undefined;
  const totalIdx = lines.findLastIndex(
    (l) => /razem|suma|do zapł|do zapłac|total|należn/i.test(l.toLowerCase())
  );
  if (totalIdx >= 0) {
    const amounts = findAmountsPL(lines[totalIdx]);
    if (amounts.length) total = amounts[amounts.length - 1];
  }
  if (!total && items.length) {
    const s = items.reduce((a, it) => a + (it.lineTotal || 0), 0);
    total = s;
  }
  if (!total) needsReview.push("sumę");

  // ---------- VAT / sprzedaż opodatkowana ----------
  let vatTotal: number | undefined;
  let vatRate: string | undefined;
  let subtotal: number | undefined;
  for (const line of lines) {
    const low = line.toLowerCase();
    if (/podatek|vat/i.test(low)) {
      const rateM = line.match(/(\d{1,2})\s*%/);
      if (rateM) vatRate = rateM[1] + "%";
      const amtM = line.match(/(\d+[.,]\d{1,4})\s*(?:zł|pln)?\s*$/);
      if (amtM) vatTotal = toAmount(amtM[1]);
    }
    if (/sprzedaż\s*opodatkowana|opodatkowana/i.test(low)) {
      const amtM = line.match(/(\d+[.,]\d{1,4})\s*(?:zł|pln)?\s*$/);
      if (amtM) subtotal = toAmount(amtM[1]);
    }
  }

  // ---------- Płatność ----------
  let paymentMethod: string | undefined;
  for (const line of lines) {
    const low = line.toLowerCase();
    if (/płatn/i.test(low) && /gotów|karta|blik|przelew/i.test(low)) {
      if (/karta/i.test(low)) paymentMethod = "karta płatnicza";
      else if (/gotów/i.test(low)) paymentMethod = "gotówka";
      else if (/blik/i.test(low)) paymentMethod = "BLIK";
      else paymentMethod = cleanLine(line);
    }
  }

  // ---------- Kontrolna suma pozycji vs suma końcowa ----------
  if (items.length && total) {
    const sumItems = items.reduce((a, it) => a + (it.lineTotal || 0), 0);
    const diff = Math.abs(sumItems - total);
    if (diff > Math.max(0.02, total * 0.02)) {
      needsReview.push("sumę");
      checks.push({
        ok: false,
        message: `Suma pozycji (${sumItems.toFixed(2)} zł) różni się od sumy końcowej (${total.toFixed(2)} zł) – sprawdź odczytane wartości.`,
      });
    } else {
      checks.push({ ok: true, message: "Suma pozycji zgadza się z sumą końcową." });
    }
  } else if (!items.length && total) {
    checks.push({ ok: false, message: "Nie wykryto pozycji paragonu – wpisz je ręcznie przed zapisaniem." });
    needsReview.push("pozycje");
  }

  if (!store) needsReview.push("sprzedawcę (sklep)");
  if (!nip) needsReview.push("NIP");
  if (!documentNumber) needsReview.push("numer dokumentu");
  if (!paymentMethod) needsReview.push("metodę płatności");

  return {
    store,
    address,
    nip,
    documentNumber,
    cashRegister,
    cashier,
    fiscalNumber,
    date,
    time,
    items,
    total,
    subtotal,
    vatTotal,
    vatRate,
    paymentMethod,
    needsReview: [...new Set(needsReview)],
    checks,
    rawText,
  };
}

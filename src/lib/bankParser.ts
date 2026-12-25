// Notatnik Mamy – parser CSV z banku ING (przeniesione z ZESTAWIENIA)
// Obsługa: UTF-8, Windows-1250, separatory ; , tab, pola w cudzysłowie, polskie znaki,
// daty DD.MM.YYYY / DD-MM-YYYY / DD/MM/YYYY / YYYY-MM-DD, fallback na datę księgowania.

import type { BankTransaction, ImportResult } from "./bankTypes";

const EXCLUDED_FROM_REAL = new Set([
  "Smart Saver",
  "Transfer własny",
  "Transfer rodzinny",
  "Transfer bankowy",
  "Spłata karty",
  "Ignoruj",
]);

const EXCLUDED_FROM_INCOME = new Set([
  "Smart Saver",
  "Transfer własny",
  "Transfer rodzinny",
  "Transfer bankowy",
  "Spłata karty",
  "Wypłata",
  "Ignoruj",
]);

export const RULE_CAT_NAMES: Record<number, string> = {
  1: "Bankowość / finanse / płatności",
  2: "Spożywcza / gastronomia",
  3: "Odzież / tekstylia / beauty",
  4: "Zwierzęta",
  5: "Używki",
  6: "Instytucje / transport",
  7: "Pozostałe",
};

export function parseDatePL(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s || s.toUpperCase() === "BRAK") return null;
  let m = s.match(/^(\d{4})[.\/\-](\d{2})[.\/\-](\d{2})$/);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  m = s.match(/^(\d{1,2})[.\/\-](\d{1,2})[.\/\-](\d{4})$/);
  if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  return null;
}

export function fmtDatePL(d: Date | null | undefined): string {
  if (!d || isNaN(d.getTime())) return "BRAK";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}`;
}

export function monthKey(d: Date | null | undefined): string | null {
  if (!d || isNaN(d.getTime())) return null;
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function parseAmount(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const v = parseFloat(String(raw).replace(/\s+/g, "").replace(/PLN|EUR|USD/gi, "").replace(",", "."));
  return Number.isFinite(v) ? v : null;
}

export function parseCSVLine(line: string, sep: string): string[] {
  const res: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (q && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        q = !q;
      }
    } else if (ch === sep && !q) {
      res.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  res.push(cur.trim());
  return res;
}

export function escHtml(str: string): string {
  return (str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function formatPLN(num: number): string {
  return num.toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " zł";
}

function detectSeparator(headerLine: string): string {
  const sc = headerLine.split(";").length;
  const co = headerLine.split(",").length;
  const tb = headerLine.split("\t").length;
  if (tb > sc && tb > co) return "\t";
  return sc > co ? ";" : ",";
}

export function parseCsvText(text: string, fileName: string): { rows: BankTransaction[]; info: { name: string; rows: number; noDateCount: number } } {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const hIdx = lines.findIndex((l) => l.toLowerCase().includes("data transakcji") && l.toLowerCase().includes("kwota"));
  if (hIdx === -1) {
    return { rows: [], info: { name: fileName, rows: 0, noDateCount: 0 } };
  }

  const sep = detectSeparator(lines[hIdx]);
  const headers = parseCSVLine(lines[hIdx], sep).map((h) => h.replace(/^"|"$/g, "").trim());

  const iD = headers.findIndex((h) => h.toLowerCase().includes("data transakcji"));
  const iB = headers.findIndex((h) => h.toLowerCase().includes("data ksi"));
  const iC = headers.findIndex((h) => h.toLowerCase().includes("kontrahent"));
  const iT = headers.findIndex((h) => h.toLowerCase().includes("tytu"));
  const iA = headers.findIndex((h) => h.toLowerCase().includes("kwota"));
  const iNr = 7;

  const rows: BankTransaction[] = [];
  let noDateCount = 0;

  for (let i = hIdx + 1; i < lines.length; i++) {
    const cols = parseCSVLine(lines[i], sep);
    if (cols.length < 3) continue;

    const dateTxRaw = iD >= 0 ? cols[iD] : "";
    const dateBookRaw = iB >= 0 ? cols[iB] : "";
    const contractor = iC >= 0 ? cols[iC] : "";
    const title = iT >= 0 ? cols[iT] : "";
    const amount = iA >= 0 ? parseAmount(cols[iA]) : null;

    if (amount === null && !contractor && !title) continue;

    let date = parseDatePL(dateTxRaw);
    let dateUsed = dateTxRaw;
    if (!date) {
      date = parseDatePL(dateBookRaw);
      dateUsed = dateBookRaw || dateTxRaw || "(BRAK)";
      if (!date) noDateCount++;
    }
    const d = date || new Date(NaN);
    const month = monthKey(d);

    const txNr = iNr < cols.length ? cols[iNr].replace(/['\s]/g, "") : "";
    const signature = txNr || `${dateUsed}|${contractor}|${title}|${amount}`;

    rows.push({
      data: d ? d.toISOString().slice(0, 10) : "",
      kwota: amount || 0,
      kierunek: (amount || 0) < 0 ? "wydatek" : "przychód",
      kategoria: "",
      sprzedawca: contractor.trim(),
      kanal: "stacjonarny",
      status: "potwierdzony",
      opis: title.trim(),
      bankSource: fileName,
      contractorRaw: contractor.trim(),
      contractorCanon: contractor.trim() || "(BRAK KONTRAHENTA)",
      originalTitle: title.trim(),
      signature,
      source: fileName,
      mapped: false,
    } as BankTransaction);
  }

  return { rows, info: { name: fileName, rows: rows.length, noDateCount } };
}

export function classifyBankRow(
  contractorRaw: string,
  title: string,
  amount: number,
  permanentRules: Record<string, string>,
  rulesArray: Array<{ match: RegExp; category: number; label: string }>,
  patternRules: Array<{ cat: string; patterns: string[] }>,
  userRules: Record<string, string>
): { category: string; finalCategory: string; isSmartSaver: boolean; familyPerson: string; mapped: boolean } {
  const key = contractorRaw.trim();
  const t = (title || "").toLowerCase();
  const u = key.toUpperCase();
  const hay = `${key} ${title || ""}`.toUpperCase();

  if (t.includes("smart saver") || u.includes("SMART SAVER")) {
    return { category: "Smart Saver", finalCategory: "Smart Saver", isSmartSaver: true, familyPerson: "", mapped: true };
  }

  const familyPat = /PRZELEW NA TELEFON|JOANNA KOWALEWSKA|KOWALEWSKA JOANNA|SEBASTIAN MARTA|MIKLAS MARTA|MARTA MIKLAS|DZIUBECZEK|MAMA\/1|KATARZYNA SZCZERBA|SZCZERBA KATARZYNA|KOCHANIE|MARTUS|BRAT|FRYZJER|MOJ|DOM|DON|CIOR|ROBERT STEINMANN|ROBERT ERA|MONIKA SLUPSK|JUSTYNA WYPART|KOZIOŁ MARCIN|Revolut/;
  if (familyPat.test(hay)) {
    let person = "";
    if (/JOANNA KOWALEWSKA|KOWALEWSKA JOANNA|JOANNA|MAMA|MAMA\/1|KOCHANIE/.test(u)) person = "Joanna Kowalewska";
    else if (/SEBASTIAN MARTA/.test(u)) person = "Sebastian Marta";
    else if (/MIKLAS MARTA|MARTA MIKLAS|MARTA|MARTUS|Marta niemcy|Marta nowy nuner/.test(u)) person = "Marta Miklas";
    else if (/DZIUBECZEK/.test(u)) person = "Dziubeczek";
    else if (/MAMA\/1/.test(u)) person = "Joanna Kowalewska";
    else if (/KATARZYNA SZCZERBA|SZCZERBA KATARZYNA|KATARZYNA H SZCZERBA/.test(u)) person = "Katarzyna Szczerba";
    else if (/JACEK KOWALEWSKI|BRAT/.test(u)) person = "Jacek Kowalewski";
    else if (/MARCIN KOWALEWSKI|KOWALEWSKI MARCIN|MARCIN PIOTR KOWALEWSKI|MARCIN P KOWALEWSKI|DRZYMAŁY|DOM|DON/.test(u)) person = "Marcin Kowalewski";
    else if (/KOZIOŁ MARCIN|KOZIOŁ\s*MARCIN|MARCIN\s*KOZIOŁ/.test(u)) person = "Inne osoby i firmy";
    else if (/FRYZJER/.test(u)) person = "Marcin Kowalewski";
    else if (/MOJ/.test(u)) person = "Marcin Kowalewski";
    else if (/CIOR/.test(u)) person = "Katarzyna Szczerba";
    else if (/ROBERT STEINMANN|ROBERT ERA|ROBERT/.test(u)) person = "Inne osoby i firmy";
    else if (/MONIKA SLUPSK|MONIKA/.test(u)) person = "Inne osoby i firmy";
    else if (/JUSTYNA WYPART/.test(u)) person = "Inne osoby i firmy";
    else person = "Przelew na telefon";

    return {
      category: "Transfer rodzinny",
      finalCategory: "Transfer rodzinny",
      isSmartSaver: false,
      familyPerson: person,
      mapped: true,
    };
  }

  if (userRules && userRules[key]) {
    return {
      category: userRules[key],
      finalCategory: userRules[key],
      isSmartSaver: false,
      familyPerson: "",
      mapped: true,
    };
  }

  if (permanentRules && permanentRules[key]) {
    return {
      category: permanentRules[key],
      finalCategory: permanentRules[key],
      isSmartSaver: false,
      familyPerson: "",
      mapped: true,
    };
  }

  if (rulesArray) {
    for (const rule of rulesArray) {
      if (rule.match.test(key)) {
        const catName = RULE_CAT_NAMES[rule.category] || "Pozostałe";
        return { category: catName, finalCategory: catName, isSmartSaver: false, familyPerson: "", mapped: true };
      }
    }
  }

  if (patternRules) {
    for (const rule of patternRules) {
      if (rule.patterns.some((p) => hay.includes(p.toUpperCase()))) {
        return { category: rule.cat, finalCategory: rule.cat, isSmartSaver: false, familyPerson: "", mapped: true };
      }
    }
  }

  return {
    category: amount > 0 ? "Wpływy inne" : "Inne",
    finalCategory: amount > 0 ? "Wpływy inne" : "Inne",
    isSmartSaver: false,
    familyPerson: "",
    mapped: false,
  };
}

export function canonicalContractor(rawName: string, title: string): string {
  const c = (rawName || "").trim();
  const t = (title || "").toLowerCase();
  const u = c.toUpperCase();
  if (t.includes("smart saver")) return "Smart Saver";
  if (/\bPRZELEW WŁASNY\b/.test(t) || /PRZELEW WŁASNY/.test(u)) return "Przelew własny (Marcin)";
  if (/ZABKA|ŻABKA/.test(u)) return "Żabka";
  if (/NETTO/.test(u)) return "Netto";
  if (/BIEDRONKA|JMP S\.A\./.test(u)) return "Biedronka";
  if (/XTB/.test(u)) return "XTB";
  if (/VINTED/.test(u)) return "Vinted";
  if (/KOWALEWSKI MARCIN|MARCIN KOWALEWSKI/.test(u)) return "Przelew własny (Marcin)";
  if (/JOANNA KOWALEWSKA|KOWALEWSKA JOANNA/.test(u)) return "Joanna Kowalewska";
  if (/MIKLAS MARTA|SEBASTIAN MARTA|DZIUBECZEK|MAMA\/1|JACEK KOWALEWSKI/.test(u)) return "Transfer rodzinny (bliska rodzina)";
  if (/ING BANK/.test(u) || /CITY MARCIN/.test(u)) return "Bank / transfer własny";
  if (/NOVIA/.test(u)) return "NOVIA (wypłata)";
  return c || "(BRAK KONTRAHENTA)";
}

export function normalizePerson(rawName: string, title: string): string {
  const c = String(rawName || "").trim();
  const t = String(title || "");
  const u = c.toUpperCase();
  const tu = t.toUpperCase();

  const sd = (s: string) =>
    String(s || "")
      .toUpperCase()
      .replace(/Ą/g, "A").replace(/Ć/g, "C").replace(/Ę/g, "E").replace(/Ł/g, "L")
      .replace(/Ń/g, "N").replace(/Ó/g, "O").replace(/Ś/g, "S").replace(/Ź/g, "Z").replace(/Ż/g, "Z");
  const un = sd(u);
  const unsp = un.replace(/\s+/g, "");

  if (/KOZIOŁ\s*MARCIN|MARCIN\s*KOZIOŁ/.test(u) || /KOZIOŁ\s*MARCIN|MARCIN\s*KOZIOŁ/.test(tu))
    return "Inne osoby i firmy";

  if (/OD\s*MIKLAS\s*MARTA|OD\s*MARTA\s*MIKLAS|OD\s*SEBASTIAN\s*MARTA/.test(tu)) return "Marta Miklas";
  if (/OD\s*MARCIN\s*KOZIOŁ|OD\s*KOZIOŁ\s*MARCIN/.test(tu) || u === "KOZIOŁ MARCIN") return "Inne osoby i firmy";

  if (
    u === "KATARZYNA SZCZERBA" || u === "SZCZERBA KATARZYNA" || u === "KATARZYNA H SZCZERBA" ||
    u === "KOCHANIE" || u === "DZIUBECZEK" ||
    u === "SZCZERBA KATARZYNA UL DRZYMAŁY 6/2M6 44-120 PYSKOWICE" ||
    u === "KATARZYNA SZCZERBA UL. DRZYMAŁY 6/2/6 44-120 PYSKOWICE PL" ||
    unsp.includes("SZCZERBAKATARZYNAULDRZYMALY6/2M644-120PYSKOWICE") ||
    (/KATARZYNA SZCZERBA/.test(tu) && (/REVOLUT/.test(u) || /CIOR/.test(u)))
  )
    return "Katarzyna Szczerba";

  if (
    u === "MARTA MIKLAS" || u === "MIKLAS MARTA" || u === "MIKLAS MARTA DRZYMAŁY 6/2/6 44-120 PYSKOWICE" ||
    u === "MARTA NIEMCY" || u === "MARTA NOWY NUMER" || un === "MARTUS" || u === "MARTA" || u === "SEBASTIAN MARTA"
  )
    return "Marta Miklas";

  if (u === "JOANNA KOWALEWSKA" || u === "KOWALEWSKA JOANNA" || u === "JOANNA" || u === "MAMA" || u === "MAMA/1")
    return "Joanna Kowalewska";

  if (u === "JACEK KOWALEWSKI" || u === "BRAT") return "Jacek Kowalewski";

  if (
    u === "MARCIN PIOTR KOWALEWSKI" || u === "MARCIN P KOWALEWSKI" || u === "MARCIN KOWALEWSKI" ||
    u === "MARCIN MBANK" || u === "DRZYMAŁY 6/2/6" || u === "DOM" || u === "DON"
  )
    return "Marcin Kowalewski";

  if (/\bFRYZJER\b/.test(u) || /\bFRYZJER\b/.test(tu) || /\bMOJ\b/.test(u) || /\bMOJ\b/.test(tu))
    return "Marcin Kowalewski";

  const phoneMatch = tu.match(/\+48XXXXXX(\d{3})/);
  const phoneEnding = phoneMatch ? phoneMatch[1] : null;
  if (phoneEnding === "838") return "Joanna Kowalewska";
  if (phoneEnding === "423") return "Katarzyna Szczerba";
  if (phoneEnding === "168") return "Jacek Kowalewski";
  if (phoneEnding === "088") return "Marta Miklas";
  if (phoneEnding === "033" || phoneEnding === "650") return "Marta Miklas";
  if (phoneEnding === "812") return "Marcin Kowalewski";

  if (
    u === "KOZIOŁ MARCIN" || u === "ROBERT STEINMANN" || u === "ROBERT" || u === "ROBERT ERA" ||
    u === "ROBERT ERA TYTOŃ" || u === "MONIKA SLUPSK" || u === "SŁAWOMIR GRABOWSKI" || u === "JUSTYNA WYPART"
  )
    return "Inne osoby i firmy";

  return "Inne osoby i firmy";
}

import { buildCanonicalSignature, isSameEconomicTransaction } from "./bankSignature";

function getSignature(r: BankTransaction): string {
  return r.signature || buildCanonicalSignature(r) || "";
}

export function deduplicateTransactions(
  existing: BankTransaction[],
  incoming: BankTransaction[]
): { newRows: BankTransaction[]; duplicates: BankTransaction[] } {
  const existingBySig = new Map<string, BankTransaction[]>();
  for (const r of existing) {
    const sig = getSignature(r);
    if (sig) {
      if (!existingBySig.has(sig)) existingBySig.set(sig, []);
      existingBySig.get(sig)!.push(r);
    }
  }

  const newRows: BankTransaction[] = [];
  const duplicates: BankTransaction[] = [];

  for (const r of incoming) {
    const sig = getSignature(r);
    const candidates = sig ? existingBySig.get(sig) : undefined;

    // Jeśli sygnatura pasuje, sprawdź czy to nie są różne nogi przelewu własnego
    // (ten sam TXID, różny znak kwoty = różne transakcje)
    let isDup = false;
    if (candidates && candidates.length > 0) {
      const exactMatch = candidates.find((c) => isSameEconomicTransaction(c, r));
      if (exactMatch) {
        isDup = true;
      }
    }

    if (isDup) {
      duplicates.push(r);
    } else {
      newRows.push(r);
      if (sig) {
        if (!existingBySig.has(sig)) existingBySig.set(sig, []);
        existingBySig.get(sig)!.push(r);
      }
    }
  }

  return { newRows, duplicates };
}

/**
 * Sprawdza czy przychodząca transakcja już istnieje w zbiorze istniejącym,
 * porównując po wszystkich istotnych polach ekonomicznych (nie tylko sygnaturę).
 * Używane przy zapisie do Firebase, aby uniknąć duplikatów pod różnymi kluczami.
 */
export function findExistingTransaction(
  existing: BankTransaction[],
  incoming: BankTransaction
): BankTransaction | undefined {
  const incomingSig = incoming.signature || buildCanonicalSignature(incoming);
  for (const r of existing) {
    const existingSig = r.signature || buildCanonicalSignature(r);
    if (existingSig && existingSig === incomingSig) {
      return r;
    }
    // Różne nogi przelewu własnego (ten sam TXID, różny znak kwoty) nie są duplikatami
    if (isSameEconomicTransaction(r, incoming)) {
      return r;
    }
  }
  return undefined;
}

export function computeKPI(rows: BankTransaction[]) {
  const payroll = rows
    .filter((r) => r.kategoria === "Wypłata" && r.kierunek === "przychód")
    .reduce((s, r) => s + r.kwota, 0);
  const incomeAll = rows
    .filter((r) => r.kierunek === "przychód" && !EXCLUDED_FROM_INCOME.has(r.kategoria))
    .reduce((s, r) => s + r.kwota, 0);
  const spendReal = rows
    .filter((r) => r.kierunek === "wydatek" && !EXCLUDED_FROM_REAL.has(r.kategoria))
    .reduce((s, r) => s + r.kwota, 0);
  const smartSaverRows = rows.filter((r) => r.isSmartSaver || r.kategoria === "Smart Saver");
  const smartSaverOut = smartSaverRows.filter((r) => r.kierunek === "wydatek").reduce((s, r) => s + r.kwota, 0);
  const smartSaverIn = smartSaverRows.filter((r) => r.kierunek === "przychód").reduce((s, r) => s + r.kwota, 0);
  const familyTransfers = rows.filter((r) => r.kategoria === "Transfer rodzinny").reduce(
    (s, r) => s + (r.kierunek === "przychód" ? r.kwota : -r.kwota),
    0
  );

  return { payroll, incomeAll, spendReal, smartSaverOut, smartSaverIn, familyTransfers };
}

export function bankTransactionToTransaction(bt: BankTransaction, id: string) {
  return {
    id,
    // Oryginalna sygnatura zachowana jako pole danych – nie jest używana jako klucz Firebase
    sourceSignature: bt.signature,
    data: bt.data,
    kwota: Math.abs(bt.kwota),
    kierunek: bt.kierunek,
    kategoria: bt.kategoria,
    sprzedawca: bt.sprzedawca,
    kanal: bt.kanal,
    status: bt.status,
    opis: bt.opis,
    documentId: undefined,
    obligationId: undefined,
    templateId: undefined,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    bankSource: bt.bankSource,
    importId: bt.importId,
    originalTxId: bt.originalTxId,
    signature: bt.signature,
    contractorRaw: bt.contractorRaw,
    contractorCanon: bt.contractorCanon,
    originalTitle: bt.originalTitle,
    appliedRule: bt.appliedRule,
    isSmartSaver: bt.isSmartSaver,
    familyPerson: bt.familyPerson,
    mapped: bt.mapped,
  };
}
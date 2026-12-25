// Notatnik Mamy – usługa danych bankowych z Firebase RTDB.
// Odczytuje transakcje, reguły, kontrahentów i agregaty z notatnik_mamy/bank_data.
// Obsługa dużych zbiorów: paginacja, odczyt po banku i zakresie dat, agregaty gotowe.

import {
  ref,
  set,
  update,
  remove,
  onValue,
  off,
  get,
  type DataSnapshot,
} from "firebase/database";
import { db } from "@/services/firebase/config";
import type { BankTransaction, PatternRule, ContractorEntry } from "@/lib/bankTypes";
import { buildCanonicalSignature, createFirebaseKey } from "@/lib/bankSignature";

const BANK_ROOT = "notatnik_mamy/bank_data";

function bankPath(sub: string): string {
  return `${BANK_ROOT}/${sub}`;
}

function transactionsPath(bank: string): string {
  return `${bankPath("transactions")}/${bank}`;
}

// ---------- Typy pomocnicze ----------
export interface BankDataPage {
  transactions: BankTransaction[];
  total: number;
  hasMore: boolean;
}

export interface BankAggregate {
  monthly: Record<string, { income: number; expense: number; count: number }>;
  yearly: Record<string, { income: number; expense: number; count: number }>;
  categories: Record<string, number>;
  family: Record<string, number>;
  totalIn: number;
  totalOut: number;
  generatedAt: string;
}

export interface SyncMetadata {
  lastSync: string | null;
  transactionCount: number;
  status: string;
  updatedAt: string | null;
  banks: string[];
}

// ---------- Zapis transakcji (używany przez ZESTAWIENIA, tutaj dla pełności) ----------
export async function saveBankTransactions(bank: string, transactions: Record<string, any>): Promise<void> {
  await update(ref(db, transactionsPath(bank)), transactions);
}

export async function saveBankTransaction(bank: string, id: string, data: any): Promise<void> {
  await set(ref(db, `${transactionsPath(bank)}/${id}`), data);
}

export async function saveBankTransactionWithKey(
  bank: string,
  transaction: BankTransaction
): Promise<{ key: string; created: boolean }> {
  const canonicalSig = buildCanonicalSignature(transaction);
  const key = createFirebaseKey(canonicalSig);

  const snap = await get(ref(db, `${transactionsPath(bank)}/${key}`));
  const existing = snap.val();
  if (existing) {
    return { key, created: false };
  }

  const dataToSave = {
    ...transaction,
    signature: canonicalSig,
  };
  await set(ref(db, `${transactionsPath(bank)}/${key}`), dataToSave);
  return { key, created: true };
}

export async function bankTransactionExists(
  bank: string,
  signature: string
): Promise<boolean> {
  const snap = await get(ref(db, transactionsPath(bank)));
  const data = snap.val() ?? {};
  for (const [, val] of Object.entries(data)) {
    const rec = val as any;
    if (rec.signature === signature || rec.originalTxId === signature) {
      return true;
    }
  }
  return false;
}

export async function findBankTransactionBySignature(
  bank: string,
  signature: string
): Promise<{ key: string; data: BankTransaction } | null> {
  const snap = await get(ref(db, transactionsPath(bank)));
  const data = snap.val() ?? {};
  for (const [key, val] of Object.entries(data)) {
    const rec = val as any;
    if (rec.signature === signature || rec.originalTxId === signature) {
      return { key, data: rec as BankTransaction };
    }
  }
  return null;
}

// ---------- Kontrola integralności ----------

export interface IntegrityIssue {
  type: "missing" | "extra" | "duplicate" | "collision";
  firebaseKey?: string;
  signature?: string;
  dateISO?: string;
  amount?: number;
  title?: string;
  contractor?: string;
  details?: string;
}

export interface IntegrityReport {
  csvCount: number;
  firebaseCount: number;
  uniqueCount: number;
  missing: IntegrityIssue[];
  extra: IntegrityIssue[];
  duplicates: IntegrityIssue[];
  collisions: IntegrityIssue[];
  newRecords: IntegrityIssue[];
  syncErrors: IntegrityIssue[];
}

export async function checkIntegrity(
  bank: string,
  csvTransactions: BankTransaction[]
): Promise<IntegrityReport> {
  const report: IntegrityReport = {
    csvCount: csvTransactions.length,
    firebaseCount: 0,
    uniqueCount: 0,
    missing: [],
    extra: [],
    duplicates: [],
    collisions: [],
    newRecords: [],
    syncErrors: [],
  };

  const snap = await get(ref(db, transactionsPath(bank)));
  const firebaseData = snap.val() ?? {};
  const firebaseRecords: Array<{ key: string; data: any }> = [];
  for (const [key, val] of Object.entries(firebaseData)) {
    firebaseRecords.push({ key, data: val as any });
  }
  report.firebaseCount = firebaseRecords.length;

  const firebaseBySig = new Map<string, Array<{ key: string; data: any }>>();
  for (const rec of firebaseRecords) {
    const sig = rec.data.signature || buildCanonicalSignature(rec.data) || rec.data.originalTxId || rec.key;
    if (!firebaseBySig.has(sig)) firebaseBySig.set(sig, []);
    firebaseBySig.get(sig)!.push(rec);
  }

  for (const [sig, recs] of firebaseBySig) {
    if (recs.length > 1) {
      report.duplicates.push({
        type: "duplicate",
        firebaseKey: recs[0].key,
        signature: sig,
        dateISO: recs[0].data.dateISO || recs[0].data.date,
        amount: recs[0].data.amount,
        title: recs[0].data.title || recs[0].data.opis || recs[0].data.originalTitle,
        contractor: recs[0].data.contractor || recs[0].data.contractorCanon || recs[0].data.contractorRaw || recs[0].data.sprzedawca,
        details: `${recs.length} rekordy z tą samą sygnaturą: ${recs.map((r) => r.key).join(", ")}`,
      });
    }
  }

  report.uniqueCount = firebaseBySig.size;

  const csvBySig = new Map<string, BankTransaction>();
  for (const tx of csvTransactions) {
    const sig = tx.signature || buildCanonicalSignature(tx) || tx.originalTxId || tx.id || "";
    if (sig) csvBySig.set(sig, tx);
  }

  for (const [sig, tx] of csvBySig) {
    if (!firebaseBySig.has(sig)) {
      const txid = tx.originalTxId || "";
      let foundByTxid = false;
      if (txid) {
        for (const rec of firebaseRecords) {
          if (rec.data.originalTxId === txid) {
            foundByTxid = true;
            break;
          }
        }
      }
      if (!foundByTxid) {
        report.missing.push({
          type: "missing",
          signature: sig,
          dateISO: tx.dateISO || tx.date,
          amount: tx.amount !== undefined ? tx.amount : (tx.kierunek === "wydatek" ? -Math.abs(tx.kwota || 0) : Math.abs(tx.kwota || 0)),
          title: tx.title || tx.opis || tx.originalTitle,
          contractor: tx.contractorCanon || tx.contractor || tx.contractorRaw || tx.sprzedawca,
          details: "Rekord z CSV nie znaleziony w Firebase",
        });
      }
    }
  }

  for (const [sig, recs] of firebaseBySig) {
    if (!csvBySig.has(sig)) {
      let foundByTxid = false;
      for (const rec of recs) {
        const txid = rec.data.originalTxId || "";
        if (txid) {
          for (const tx of csvTransactions) {
            if (tx.originalTxId === txid) {
              foundByTxid = true;
              break;
            }
          }
        }
        if (foundByTxid) break;
      }
      if (!foundByTxid) {
        report.extra.push({
          type: "extra",
          firebaseKey: recs[0].key,
          signature: sig,
          dateISO: recs[0].data.dateISO || recs[0].data.date,
          amount: recs[0].data.amount,
          title: recs[0].data.title || recs[0].data.opis || recs[0].data.originalTitle,
          contractor: recs[0].data.contractor || recs[0].data.contractorCanon || recs[0].data.contractorRaw || recs[0].data.sprzedawca,
          details: "Rekord w Firebase nie ma odpowiednika w CSV",
        });
      }
    }
  }

  return report;
}

export async function removeBankTransaction(bank: string, id: string): Promise<void> {
  await remove(ref(db, `${transactionsPath(bank)}/${id}`));
}

// ---------- Odczyt transakcji z paginacją ----------
export async function getBankTransactionsPage(
  bank: string,
  pageSize = 500,
  startAfter?: string
): Promise<BankDataPage> {
  const snap = await get(ref(db, transactionsPath(bank)));
  const data = snap.val() ?? {};
  const entries = Object.entries(data).map(([key, val]: any) => ({ id: key, ...val })) as BankTransaction[];
  entries.sort((a, b) => String(b.dateISO || b.date || "").localeCompare(String(a.dateISO || a.date || "")));

  let startIndex = 0;
  if (startAfter) {
    startIndex = entries.findIndex((e) => e.id === startAfter) + 1;
    if (startIndex <= 0) startIndex = 0;
  }

  const page = entries.slice(startIndex, startIndex + pageSize);
  return {
    transactions: page,
    total: entries.length,
    hasMore: startIndex + pageSize < entries.length,
  };
}

export async function getBankTransactionsByDateRange(
  bank: string,
  dateFrom: string,
  dateTo: string,
  limit = 5000
): Promise<BankTransaction[]> {
  const snap = await get(ref(db, transactionsPath(bank)));
  const data = snap.val() ?? {};
  const entries = Object.entries(data).map(([key, val]: any) => ({ id: key, ...val })) as BankTransaction[];
  return entries
    .filter((t) => (t.dateISO || "") >= dateFrom && (t.dateISO || "") <= dateTo)
    .sort((a, b) => String(b.dateISO || "").localeCompare(String(a.dateISO || "")))
    .slice(0, limit);
}

export async function getAllBankTransactions(bank?: string): Promise<BankTransaction[]> {
  if (bank) {
    const snap = await get(ref(db, transactionsPath(bank)));
    const data = snap.val() ?? {};
    return Object.entries(data).map(([key, val]: any) => ({ id: key, ...val })) as BankTransaction[];
  }
  // Wszystkie banki
  const snap = await get(ref(db, bankPath("transactions")));
  const data = snap.val() ?? {};
  const result: BankTransaction[] = [];
  for (const [bankName, bankData] of Object.entries(data)) {
    const bData = bankData as Record<string, any>;
    for (const [key, val] of Object.entries(bData)) {
      result.push({ id: key, bank: bankName, ...val } as BankTransaction);
    }
  }
  return result;
}

// ---------- Subskrypcja wszystkich transakcji bankowych (płaska struktura) ----------

export type AllBankTransactionsListener = (transactions: BankTransaction[], metadata: { total: number; lastUpdate: string | null }) => void;

export function subscribeAllBankTransactions(
  callback: AllBankTransactionsListener
): () => void {
  const r = ref(db, bankPath("transactions"));
  const unsubscribe = onValue(r, (snapshot: DataSnapshot) => {
    const data = snapshot.val() ?? {};
    const entries: BankTransaction[] = [];
    // Iteruj po wszystkich bankach i ich rekordach – 1 rekord Firebase = 1 transakcja
    for (const [bankName, bankData] of Object.entries(data)) {
      const bData = bankData as Record<string, any>;
      for (const [key, val] of Object.entries(bData)) {
        entries.push({ id: key, bank: bankName, ...val } as BankTransaction);
      }
    }
    entries.sort(
      (a, b) =>
        String(b.dateISO || b.date || "").localeCompare(String(a.dateISO || a.date || ""))
    );
    callback(entries, { total: entries.length, lastUpdate: new Date().toISOString() });
  });
  return () => off(r, "value", unsubscribe as any);
}

// ---------- Subskrypcja w czasie rzeczywistym (dla pojedynczego banku, ograniczona) ----------
export type BankTransactionsListener = (transactions: BankTransaction[], metadata: { total: number; lastUpdate: string | null }) => void;

export function subscribeBankTransactions(
  bank: string,
  callback: BankTransactionsListener
): () => void {
  const r = ref(db, transactionsPath(bank));
  const unsubscribe = onValue(r, (snapshot: DataSnapshot) => {
    const data = snapshot.val() ?? {};
    const entries: BankTransaction[] = Object.entries(data).map(([key, val]: any) => ({
      id: key,
      bank,
      ...val,
    })) as BankTransaction[];
    entries.sort(
      (a, b) =>
        String(b.dateISO || b.date || "").localeCompare(String(a.dateISO || a.date || ""))
    );
    callback(entries, { total: entries.length, lastUpdate: new Date().toISOString() });
  });
  return () => off(r, "value", unsubscribe as any);
}

// ---------- Agregaty ----------
export async function getBankAggregates(): Promise<BankAggregate | null> {
  const snap = await get(ref(db, bankPath("summaries")));
  if (!snap.exists()) return null;
  return snap.val() as BankAggregate;
}

export function subscribeBankAggregates(callback: (agg: BankAggregate | null) => void): () => void {
  const r = ref(db, bankPath("summaries"));
  const unsubscribe = onValue(r, (snapshot: DataSnapshot) => {
    callback(snapshot.exists() ? (snapshot.val() as BankAggregate) : null);
  });
  return () => off(r, "value", unsubscribe as any);
}

// ---------- Metadata synchronizacji ----------
export async function getSyncMetadata(): Promise<SyncMetadata | null> {
  const snap = await get(ref(db, bankPath("sync_metadata")));
  if (!snap.exists()) return null;
  return snap.val() as SyncMetadata;
}

export function subscribeSyncMetadata(callback: (meta: SyncMetadata | null) => void): () => void {
  const r = ref(db, bankPath("sync_metadata"));
  const unsubscribe = onValue(r, (snapshot: DataSnapshot) => {
    callback(snapshot.exists() ? (snapshot.val() as SyncMetadata) : null);
  });
  return () => off(r, "value", unsubscribe as any);
}

// ---------- Reguły ----------
export async function getBankRules(): Promise<{ permanent: Record<string, string>; pattern: PatternRule[] } | null> {
  const snap = await get(ref(db, bankPath("rules")));
  if (!snap.exists()) return null;
  return snap.val() as { permanent: Record<string, string>; pattern: PatternRule[] };
}

export function subscribeBankRules(callback: (rules: { permanent: Record<string, string>; pattern: PatternRule[] } | null) => void): () => void {
  const r = ref(db, bankPath("rules"));
  const unsubscribe = onValue(r, (snapshot: DataSnapshot) => {
    callback(snapshot.exists() ? (snapshot.val() as any) : null);
  });
  return () => off(r, "value", unsubscribe as any);
}

// ---------- Kontrahenci ----------
export async function getBankContractors(): Promise<Record<string, ContractorEntry> | null> {
  const snap = await get(ref(db, bankPath("contractors")));
  if (!snap.exists()) return null;
  return snap.val() as Record<string, ContractorEntry>;
}

export function subscribeBankContractors(callback: (contractors: Record<string, ContractorEntry> | null) => void): () => void {
  const r = ref(db, bankPath("contractors"));
  const unsubscribe = onValue(r, (snapshot: DataSnapshot) => {
    callback(snapshot.exists() ? (snapshot.val() as any) : null);
  });
  return () => off(r, "value", unsubscribe as any);
}

// ---------- Dostępne banki ----------
export async function getAvailableBanks(): Promise<string[]> {
  const snap = await get(ref(db, bankPath("transactions")));
  if (!snap.exists()) return [];
  const data = snap.val() ?? {};
  const banks = new Set<string>();
  for (const bankName of Object.keys(data)) {
    banks.add(bankName);
  }
  return Array.from(banks).sort();
}

// ---------- Stabilny identyfikator źródłowy transakcji bankowej ----------

export function extractBankId(bt: BankTransaction): string {
  return bt.signature || bt.originalTxId || bt.id || "";
}

// ---------- Konwersja BankTransaction -> Notatnik Transaction ----------
export function bankTransactionToNotatnikTransaction(bt: BankTransaction, id?: string): any {
  const secureId = id || bt.id || bt.signature || "";
  return {
    id: secureId,
    // Oryginalna sygnatura z ZESTAWIENIA zachowana jako pole danych – nie jest kluczem Firebase
    sourceSignature: bt.signature,
    bank: bt.bank || "",
    data: bt.dateISO ? bt.dateISO.slice(0, 10) : (bt.date || ""),
    kwota: Math.abs(bt.amount || 0),
    kierunek: (bt.amount || 0) < 0 ? "wydatek" : "przychód",
    kategoria: bt.finalCategory || bt.category || "Inne",
    sprzedawca: bt.contractorCanon || bt.contractor || bt.sprzedawca || "",
    kanal: bt.kanal || "stacjonarny",
    status: "potwierdzony",
    opis: bt.title || bt.opis || bt.originalTitle || "",
    documentId: undefined,
    obligationId: undefined,
    templateId: undefined,
    createdAt: bt.createdAt || new Date().toISOString(),
    updatedAt: bt.updatedAt || new Date().toISOString(),
    bankSource: bt.bank || bt.source || "",
    importId: bt.importId,
    originalTxId: bt.originalTxId || bt.signature,
    signature: bt.signature,
    contractorRaw: bt.contractorRaw,
    contractorCanon: bt.contractorCanon,
    originalTitle: bt.originalTitle,
    appliedRule: bt.appliedRule,
    isSmartSaver: bt.isSmartSaver || false,
    familyPerson: bt.familyPerson,
    mapped: bt.mapped !== false,
    bankSourceName: bt.bank,
  };
}
// Notatnik Mamy – usługa danych bankowych z Firebase RTDB.
// Odczytuje transakcje, reguły, kontrahentów i agregaty z notatnik_mamy/bank_data.
// Obsługa dużych zbiorów: paginacja, odczyt po banku i zakresie dat, agregaty gotowe.

import {
  ref,
  push,
  set,
  update,
  remove,
  onValue,
  off,
  get,
  type DataSnapshot,
} from "firebase/database";
import { db } from "@/services/firebase/config";
import type { BankTransaction, BankRule, PatternRule, ContractorEntry } from "@/lib/bankTypes";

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
    account: (bt as any).account || "",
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
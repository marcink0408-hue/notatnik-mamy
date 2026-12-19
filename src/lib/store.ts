// Notatnik Mamy – centralny magazyn (store.ts).
// Wszystkie widoki zakładek czytają i edytują ten wspólny magazyn.
// Źródłem danych jest db.ts (Firebase Realtime Database lub localStorage).

import { createContext, useContext, useEffect, useState, useCallback, ReactNode, useMemo, createElement } from "react";
import { dbService, type StorageMode, type EntityKind, subscribeToasts, successToast, errorToast, currentMode, setStorageMode } from "./db";
import type {
  Transaction, Document, ReceiptItem, RecurringTemplate, Obligation, Warranty,
  BudgetSnapshot, ProductAlias, ChangelogEntry, StoredEntity,
} from "./types";

type EntityMap = {
  transactions: Transaction[];
  documents: Document[];
  receiptItems: ReceiptItem[];
  templates: RecurringTemplate[];
  obligations: Obligation[];
  warranties: Warranty[];
  aliases: ProductAlias[];
  budgetSnapshots: BudgetSnapshot[];
  changelog: ChangelogEntry[];
};

const KINDS: EntityKind[] = [
  "transactions", "documents", "receiptItems", "templates", "obligations",
  "warranties", "aliases", "budgetSnapshots", "changelog",
];

type Ctx = {
  data: EntityMap;
  loading: boolean;
  storageMode: StorageMode;
  setStorageMode: (m: StorageMode) => void;
  firebaseAvailable: boolean;
  firebaseReason: string | null;
  toasts: Array<{ id: string; message: string; type: "success" | "error" | "warning" }>;
  add: <T extends StoredEntity>(kind: EntityKind, data: Partial<T>) => Promise<string>;
  set: <T extends StoredEntity>(kind: EntityKind, id: string, data: Partial<T>) => Promise<void>;
  update: <T extends StoredEntity>(kind: EntityKind, id: string, data: Partial<T>) => Promise<void>;
  remove: (kind: EntityKind, id: string) => Promise<void>;
  getOnce: <T extends StoredEntity>(kind: EntityKind, id: string) => Promise<T | null>;
  removeRelated: (kind: EntityKind, id: string, relatedKinds: EntityKind[]) => Promise<{ removed: number; kept: number }>;
  getChangelogFor: (rekordId: string) => ChangelogEntry[];
};

const StoreContext = createContext<Ctx | undefined>(undefined);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<EntityMap>({
    transactions: [], documents: [], receiptItems: [], templates: [], obligations: [],
    warranties: [], aliases: [], budgetSnapshots: [], changelog: [],
  });
  const [loading, setLoading] = useState(true);
  const [storageMode, setStorageModeState] = useState<StorageMode>("online");
  const [toasts, setToasts] = useState<Array<{ id: string; message: string; type: "success" | "error" | "warning" }>>([]);

  const firebaseAvailable: boolean = true;
  const firebaseReason: string | null = null;

  useEffect(() => {
    const unsubs: (() => void)[] = [];
    let resolved = 0;
    const total = KINDS.length;
    const checkDone = () => {
      resolved += 1;
      if (resolved >= total) setLoading(false);
    };
    KINDS.forEach((kind) => {
      const unsub = dbService.subscribe(kind, (records: any[]) => {
        setData((d) => ({ ...d, [kind]: records }));
        checkDone();
      });
      unsubs.push(unsub);
    });
    return () => { unsubs.forEach((u) => u()); dbService.unsubscribeAll(); };
  }, []);

  useEffect(() => {
    setStorageModeState(currentMode());
    const unsub = subscribeToasts((t) => setToasts(t));
    return () => unsub();
  }, []);

  const add = useCallback(async <T extends StoredEntity>(kind: EntityKind, data: Partial<T>) => {
    try { return await dbService.add(kind, data); }
    catch (e: any) { errorToast(e?.message || "Błąd zapisu"); throw e; }
  }, []);

  const setRecord = useCallback(async <T extends StoredEntity>(kind: EntityKind, id: string, data: Partial<T>) => {
    try { await dbService.set(kind, id, data); }
    catch (e: any) { errorToast(e?.message || "Błąd aktualizacji"); throw e; }
  }, []);

  const updateRecord = useCallback(async <T extends StoredEntity>(kind: EntityKind, id: string, data: Partial<T>) => {
    try { await dbService.update(kind, id, data); }
    catch (e: any) { errorToast(e?.message || "Błąd aktualizacji"); throw e; }
  }, []);

  const removeRecord = useCallback(async (kind: EntityKind, id: string) => {
    try { await dbService.remove(kind, id); }
    catch (e: any) { errorToast(e?.message || "Błąd usuwania"); throw e; }
  }, []);

  const getRecord = useCallback(async <T extends StoredEntity>(kind: EntityKind, id: string) => {
    return dbService.getOnce(kind, id);
  }, []);

  const removeRelated = useCallback(async (kind: EntityKind, id: string, relatedKinds: EntityKind[]) => {
    return dbService.removeRelated(kind, id, relatedKinds);
  }, []);

  const getChangelogFor = useCallback((rekordId: string) => {
    return data.changelog.filter((c) => c.rekordId === rekordId);
  }, [data.changelog]);

  const contextValue = useMemo(() => ({
    data, loading, storageMode, setStorageMode: setStorageModeState,
    firebaseAvailable: true, firebaseReason: null,
    toasts,
    add, set: setRecord, update: updateRecord, remove: removeRecord,
    getOnce: getRecord, removeRelated, getChangelogFor,
  }), [data, loading, storageMode, toasts, add, setRecord, updateRecord, removeRecord, getRecord, removeRelated, getChangelogFor]);

  return createElement(StoreContext.Provider, { value: contextValue }, children);
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}

// Helper: pobierz encję po typie
export function useEntities<K extends EntityKind>(kind: K) {
  const { data } = useStore();
  return data[kind];
}
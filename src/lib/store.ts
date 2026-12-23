// Notatnik Mamy – centralny magazyn (store.ts).
// Wszystkie widoki zakładek czytają i edytują ten wspólny magazyn.
// Źródłem danych jest db.ts (Firebase Realtime Database lub localStorage).
// Dodatkowo ładuje dane bankowe z notatnik_mamy/bank_data (ZESTAWIENIA → Firebase).

import { createContext, useContext, useEffect, useState, useCallback, ReactNode, useMemo, createElement } from "react";
import { dbService, type StorageMode, type EntityKind, subscribeToasts, successToast, errorToast, currentMode, setStorageMode, exportAllData, exportAllDataOnline, importJsonDataLocal, importJsonDataOnline, validateImportSchema, checkFirebaseAvailability, COLLECTIONS } from "./db";
import { getAvailableBanks, subscribeBankTransactions, bankTransactionToNotatnikTransaction } from "./bankData";
import type {
  Transaction, Document, ReceiptItem, RecurringTemplate, Obligation, Warranty,
  BudgetSnapshot, ProductAlias, ChangelogEntry, StoredEntity, OcrStoreTemplate,
} from "./types";

type EntityMap = {
  transactions: Transaction[];
  documents: Document[];
  receiptItems: ReceiptItem[];
  templates: RecurringTemplate[];
  obligations: Obligation[];
  warranties: Warranty[];
  aliases: ProductAlias[];
  ocrStoreTemplates: OcrStoreTemplate[];
  budgetSnapshots: BudgetSnapshot[];
  changelog: ChangelogEntry[];
};

const KINDS: EntityKind[] = [
  "transactions", "documents", "receiptItems", "templates", "obligations",
  "warranties", "aliases", "ocrStoreTemplates", "budgetSnapshots", "changelog",
];

type Ctx = {
  data: EntityMap;
  loading: boolean;
  storageMode: StorageMode;
  setStorageMode: (m: StorageMode) => void;
  firebaseAvailable: boolean;
  firebaseReason: string | null;
  bankLoading: boolean;
  bankSyncStatus: { lastSync: string | null; transactionCount: number; status: string } | null;
  toasts: Array<{ id: string; message: string; type: "success" | "error" | "warning" }>;
  add: <T extends StoredEntity>(kind: EntityKind, data: Partial<T>) => Promise<string>;
  set: <T extends StoredEntity>(kind: EntityKind, id: string, data: Partial<T>) => Promise<void>;
  update: <T extends StoredEntity>(kind: EntityKind, id: string, data: Partial<T>) => Promise<void>;
  remove: (kind: EntityKind, id: string) => Promise<void>;
  getOnce: <T extends StoredEntity>(kind: EntityKind, id: string) => Promise<T | null>;
  removeRelated: (kind: EntityKind, id: string, relatedKinds: EntityKind[]) => Promise<{ removed: number; kept: number }>;
  getChangelogFor: (rekordId: string) => ChangelogEntry[];
  exportAll: () => Promise<Record<string, any[]>>;
  importAll: (data: Record<string, any[]>, confirm: boolean) => Promise<{ valid: boolean; counts: Record<string, number>; errors: string[] }>;
  requestSync: () => Promise<void>;
};

const StoreContext = createContext<Ctx | undefined>(undefined);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<EntityMap>({
    transactions: [], documents: [], receiptItems: [], templates: [], obligations: [],
    warranties: [], aliases: [], ocrStoreTemplates: [], budgetSnapshots: [], changelog: [],
  });
  const [loading, setLoading] = useState(true);
  const [bankLoading, setBankLoading] = useState(true);
  const [bankSyncStatus, setBankSyncStatus] = useState<{ lastSync: string | null; transactionCount: number; status: string } | null>(null);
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

    // Ładowanie danych bankowych z Firebase (notatnik_mamy/bank_data)
    let bankResolved = false;
    const loadBankData = async () => {
      try {
        const banks = await getAvailableBanks();
        const bankUnsubs: (() => void)[] = [];
        let allBankTx: any[] = [];
        let banksResolved = 0;

        if (banks.length === 0) {
          setBankLoading(false);
          return;
        }

        banks.forEach((bank) => {
          const unsub = subscribeBankTransactions(bank, (transactions, meta) => {
            banksResolved++;
            const converted = transactions.map((bt: any) => bankTransactionToNotatnikTransaction(bt));
            allBankTx = allBankTx.filter((t) => t.bankSourceName !== bank);
            allBankTx = [...allBankTx, ...converted];

            setData((d) => ({
              ...d,
              transactions: [
                ...d.transactions.filter((t: any) => !t.bankSource),
                ...allBankTx,
              ],
            }));

            if (banksResolved >= banks.length) {
              setBankLoading(false);
              bankResolved = true;
            }
          });
          bankUnsubs.push(unsub);
        });

        // Subskrybuj metadata synchronizacji
        const { subscribeSyncMetadata } = await import("./bankData");
        const metaUnsub = subscribeSyncMetadata((meta) => {
          if (meta) setBankSyncStatus({ lastSync: meta.lastSync, transactionCount: meta.transactionCount, status: meta.status });
        });
        bankUnsubs.push(metaUnsub);

        return () => { bankUnsubs.forEach((u) => u()); };
      } catch (e) {
        console.error("[Notatnik] Błąd ładowania danych bankowych:", e);
        setBankLoading(false);
      }
    };

    loadBankData();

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

  const exportAll = useCallback(async (): Promise<Record<string, any[]>> => {
    const availability = checkFirebaseAvailability();
    if (availability.available) {
      return exportAllDataOnline();
    }
    return exportAllData();
  }, []);

  const importAll = useCallback(async (data: Record<string, any[]>, confirm: boolean): Promise<{ valid: boolean; counts: Record<string, number>; errors: string[] }> => {
    if (!confirm) {
      return { valid: false, counts: {}, errors: ["Synchronizacja wymaga potwierdzenia"] };
    }
    const schema = validateImportSchema(data);
    if (!schema.valid) {
      return schema;
    }
    const availability = checkFirebaseAvailability();
    for (const kind of Object.keys(data) as EntityKind[]) {
      const items = data[kind];
      if (availability.available) {
        await importJsonDataOnline(kind, items);
      } else {
        importJsonDataLocal(kind, items);
      }
    }
    successToast("Zaimportowano dane");
    return { valid: true, counts: schema.counts, errors: [] };
  }, []);

  const requestSync = useCallback(async (): Promise<void> => {
    const availability = checkFirebaseAvailability();
    if (!availability.available) {
      errorToast("Baza online niedostępna");
      return;
    }
    const onlineData = await exportAllDataOnline();
    const localData = exportAllData();
    let totalDiff = 0;
    for (const kind of Object.keys(COLLECTIONS) as EntityKind[]) {
      totalDiff += Math.abs((onlineData[kind] || []).length - (localData[kind] || []).length);
    }
    if (totalDiff === 0) {
      successToast("Dane są zsynchronizowane");
      return;
    }
    // Prośba o potwierdzenie synchronizacji
    const confirmed = window.confirm(
      `Znaleziono ${totalDiff} różnic w danych. Czy nadpisać dane online danymi lokalnymi?`
    );
    if (!confirmed) return;
    for (const kind of Object.keys(COLLECTIONS) as EntityKind[]) {
      await importJsonDataOnline(kind, localData[kind] || []);
    }
    successToast("Synchronizacja zakończona");
  }, []);

  const contextValue = useMemo(() => ({
    data, loading, bankLoading, bankSyncStatus, storageMode, setStorageMode: setStorageModeState,
    firebaseAvailable: true, firebaseReason: null,
    toasts,
    add, set: setRecord, update: updateRecord, remove: removeRecord,
    getOnce: getRecord, removeRelated, getChangelogFor,
    exportAll, importAll, requestSync,
  }), [data, loading, bankLoading, bankSyncStatus, storageMode, toasts, add, setRecord, updateRecord, removeRecord, getRecord, removeRelated, getChangelogFor]);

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
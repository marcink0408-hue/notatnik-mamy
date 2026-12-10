import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from "react";
import { dbService, type Collection, type AppNote, type AppReceipt, type AppDocument, type AppMedia, type AppIncome, type AppExpense, type AppGoal, type AppDebt, type AppSettings, type AppCategory, type AppChatMessage, type AppFile } from "../services/database";

type Ctx = {
  notes: AppNote[]; receipts: AppReceipt[]; documents: AppDocument[];
  media: AppMedia[]; incomes: AppIncome[]; expenses: AppExpense[];
  goals: AppGoal[]; debts: AppDebt[]; settings: AppSettings[];
  categories: AppCategory[]; chat: AppChatMessage[]; files: AppFile[];
  loading: boolean; error: string | null;
  syncStatus: "idle" | "saving" | "saved" | "offline" | "error";
  isOnline: boolean;
  addRecord: (c: Collection, d: any) => Promise<string>;
  setRecord: (c: Collection, id: string, d: any) => Promise<void>;
  updateRecord: (c: Collection, id: string, d: any) => Promise<void>;
  removeRecord: (c: Collection, id: string) => Promise<void>;
  getRecord: (c: Collection, id: string) => Promise<any>;
  setFileRecord: (id: string, n: string, t: string, s: number, u: string) => Promise<void>;
  getFileRecord: (id: string) => Promise<AppFile | null>;
  removeFileRecord: (id: string) => Promise<void>;
};

const DataContext = createContext<Ctx | undefined>(undefined);

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState({
    notes: [], receipts: [], documents: [], media: [], incomes: [],
    expenses: [], goals: [], debts: [], settings: [], categories: [],
    chat: [], files: [],
  } as any);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<Ctx["syncStatus"]>("idle");
  const [isOnline, setIsOnline] = useState(typeof navigator !== "undefined" && navigator.onLine);

  const collections: Collection[] = ["expenses", "incomes", "receipts", "notes", "documents", "bills", "goals", "debts", "settings", "categories", "chat", "files"];

  useEffect(() => {
    const unsubs: (() => void)[] = [];
    let first = true;
    let loadingEnded = false;
    collections.forEach((c) => {
      const unsub = dbService.subscribe(c, (recs: any[]) => {
        setData((p: any) => ({ ...p, [c]: recs }));
        if (first && !loadingEnded) { setLoading(false); setError(null); first = false; loadingEnded = true; }
      });
      unsubs.push(unsub);
    });
    // Safety fallback: ensure loading never stays true forever
    const timer = setTimeout(() => {
      if (!loadingEnded) { setLoading(false); setError(null); loadingEnded = true; }
    }, 10000);
    return () => { clearTimeout(timer); unsubs.forEach(u => u()); dbService.unsubscribeAll(); };
  }, []);

  useEffect(() => {
    const onO = () => { setIsOnline(true); setSyncStatus("saved"); };
    const onF = () => { setIsOnline(false); setSyncStatus("offline"); };
    window.addEventListener("online", onO);
    window.addEventListener("offline", onF);
    return () => { window.removeEventListener("online", onO); window.removeEventListener("offline", onF); };
  }, []);

  const addRecord = useCallback(async (c: Collection, d: any) => {
    setSyncStatus("saving");
    try { const id = await dbService.add(c, d); setSyncStatus("saved"); return id; }
    catch (e: any) { setSyncStatus("error"); setError(e.message || "Błąd zapisu"); throw e; }
  }, []);

  const setRecord = useCallback(async (c: Collection, id: string, d: any) => {
    setSyncStatus("saving");
    try { await dbService.set(c, id, d); setSyncStatus("saved"); }
    catch (e: any) { setSyncStatus("error"); setError(e.message || "Błąd zapisu"); throw e; }
  }, []);

  const updateRecord = useCallback(async (c: Collection, id: string, d: any) => {
    setSyncStatus("saving");
    try { await dbService.update(c, id, d); setSyncStatus("saved"); }
    catch (e: any) { setSyncStatus("error"); setError(e.message || "Błąd aktualizacji"); throw e; }
  }, []);

  const removeRecord = useCallback(async (c: Collection, id: string) => {
    setSyncStatus("saving");
    try { await dbService.remove(c, id); setSyncStatus("saved"); }
    catch (e: any) { setSyncStatus("error"); setError(e.message || "Błąd usuwania"); throw e; }
  }, []);

  const getRecord = useCallback(async (c: Collection, id: string) => {
    return dbService.getOnce(c, id);
  }, []);

  const setFileRecord = useCallback(async (id: string, n: string, t: string, s: number, u: string) => {
    await dbService.setFile(id, n, t, s, u);
  }, []);

  const getFileRecord = useCallback((id: string) => dbService.getFile(id), []);
  const removeFileRecord = useCallback((id: string) => dbService.removeFile(id), []);

  return (
    <DataContext.Provider value={{ ...data, loading, error, syncStatus, isOnline, addRecord, setRecord, updateRecord, removeRecord, getRecord, setFileRecord, getFileRecord, removeFileRecord }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used within DataProvider");
  return ctx;
}
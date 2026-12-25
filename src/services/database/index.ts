import {
  db,
  ref,
  push,
  set,
  update,
  remove,
  onValue,
  off,
  get,
  type DataSnapshot,
} from "../firebase/database";
import { DB_ROOT } from "../firebase/config";
import type {
  AppExpense,
  AppIncome,
  AppReceipt,
  AppDocument,
  AppMedia,
  AppGoal,
  AppDebt,
  AppSettings,
  AppCategory,
  AppFile,
  DbRecord,
} from "@/models";

export type {
  AppExpense,
  AppIncome,
  AppReceipt,
  AppDocument,
  AppMedia,
  AppGoal,
  AppDebt,
  AppSettings,
  AppCategory,
  AppFile,
  DbRecord,
};

const COLLECTIONS = [
  "expenses",
  "income",
  "receipts",
  "documents",
  "media",
  "goals",
  "debts",
  "settings",
  "categories",
  "files",
] as const;

type Collection = (typeof COLLECTIONS)[number];

function collectionPath(collection: Collection): string {
  return `${DB_ROOT}/${collection}`;
}

function recordPath(collection: Collection, id: string): string {
  return `${DB_ROOT}/${collection}/${id}`;
}

function makeRecord<T extends DbRecord>(id: string, data: Partial<T>): T {
  const now = new Date().toISOString();
  return {
    id,
    createdAt: now,
    updatedAt: now,
    ...data,
  } as T;
}

export class DatabaseService {
  private listeners: Map<string, () => void> = new Map();

  subscribe<T extends DbRecord>(
    collection: Collection,
    callback: (records: T[]) => void
  ): () => void {
    const path = collectionPath(collection);
    const r = ref(db as any, path);
    const unsubscribe = onValue(r, (snapshot: DataSnapshot) => {
      const data = snapshot.val() ?? {};
      const records: T[] = Object.entries(data).map(([key, val]: any) => ({
        id: key,
        ...val,
      })) as T[];
      records.sort((a, b) => {
        const da = (a.updatedAt || a.createdAt || "") as string;
        const db2 = (b.updatedAt || b.createdAt || "") as string;
        return db2.localeCompare(da);
      });
      callback(records);
    });
    this.listeners.set(path, unsubscribe);
    return unsubscribe;
  }

  unsubscribeAll(): void {
    this.listeners.forEach((unsub) => unsub());
    this.listeners.clear();
  }

  async add<T extends DbRecord>(collection: Collection, data: Partial<T>): Promise<string> {
    const path = collectionPath(collection);
    const newRef = push(ref(db as any, path));
    const record = makeRecord(newRef.key!, data);
    await set(newRef, record);
    return newRef.key!;
  }

  async set<T extends DbRecord>(collection: Collection, id: string, data: Partial<T>): Promise<void> {
    const path = recordPath(collection, id);
    await set(ref(db as any, path), makeRecord(id, data));
  }

  async update<T extends DbRecord>(collection: Collection, id: string, data: Partial<T>): Promise<void> {
    const path = recordPath(collection, id);
    await update(ref(db as any, path), {
      ...data,
      updatedAt: new Date().toISOString(),
    });
  }

  async remove(collection: Collection, id: string): Promise<void> {
    const path = recordPath(collection, id);
    await remove(ref(db as any, path));
  }

  async getOnce<T extends DbRecord>(collection: Collection, id: string): Promise<T | null> {
    const path = recordPath(collection, id);
    const snapshot = await get(ref(db as any, path));
    if (!snapshot.exists()) return null;
    return { id, ...snapshot.val() } as T;
  }

  async setFile(fileId: string, name: string, type: string, size: number, dataUrl: string): Promise<void> {
    const path = `${DB_ROOT}/files/${fileId}`;
    await set(ref(db as any, path), {
      id: fileId,
      name,
      type,
      size,
      dataUrl,
      createdAt: new Date().toISOString(),
    });
  }

  async getFile(fileId: string): Promise<AppFile | null> {
    const path = `${DB_ROOT}/files/${fileId}`;
    const snapshot = await get(ref(db as any, path));
    if (!snapshot.exists()) return null;
    return { id: fileId, ...snapshot.val() } as AppFile;
  }

  async removeFile(fileId: string): Promise<void> {
    const path = `${DB_ROOT}/files/${fileId}`;
    await remove(ref(db as any, path));
  }
}

export const dbService = new DatabaseService();
export { COLLECTIONS };
export type { Collection };
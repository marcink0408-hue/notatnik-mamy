import {
  db,
  ref,
  push,
  set,
  update,
  remove,
  onValue,
  off,
  type DataSnapshot,
} from "../firebase/database";
import { DB_ROOT } from "../firebase/config";

const COLLECTIONS = [
  "expenses",
  "incomes",
  "receipts",
  "notes",
  "documents",
  "bills",
  "goals",
  "debts",
  "settings",
  "categories",
  "chat",
  "files",
] as const;

type Collection = (typeof COLLECTIONS)[number];

export interface AppNote {
  id: string;
  text: string;
  category: string;
  createdAt: string;
  updatedAt: string;
  important?: boolean;
}

export interface AppReceipt {
  id: string;
  store: string;
  date: string;
  total: number;
  category: string;
  items: string;
  description?: string;
  imageUrl?: string;
  fileId?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  createdAt: string;
  updatedAt: string;
  linkedExpenseId?: string;
}

export interface AppDocument {
  id: string;
  name: string;
  type: string;
  date: string;
  warrantyEnd?: string;
  description?: string;
  fileId?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  createdAt: string;
  updatedAt: string;
}

export interface AppMedia {
  id: string;
  type: string;
  date: string;
  periodFrom?: string;
  periodTo?: string;
  amount: number;
  category: string;
  description?: string;
  fileId?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  createdAt: string;
  updatedAt: string;
}

export interface AppIncome {
  id: string;
  source: string;
  date: string;
  amount: number;
  category: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppExpense {
  id: string;
  name: string;
  amount: number;
  date: string;
  category: string;
  description?: string;
  store?: string;
  receiptId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppGoal {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppDebt {
  id: string;
  name: string;
  totalAmount: number;
  remainingAmount: number;
  payments: Array<{ amount: number; date: string; id: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  monthlyLimit?: number;
  aiProvider?: string;
  aiApiKey?: string;
  aiModel?: string;
  aiEndpoint?: string;
  sidebarCollapsed?: boolean;
  migrated?: boolean;
  updatedAt?: string;
}

export interface AppCategory {
  id: string;
  name: string;
  type: "expense" | "income";
  createdAt: string;
  updatedAt: string;
}

export interface AppFile {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  createdAt: string;
}

export interface AppChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

type DbRecord =
  | AppNote
  | AppReceipt
  | AppDocument
  | AppMedia
  | AppIncome
  | AppExpense
  | AppGoal
  | AppDebt
  | AppSettings
  | AppCategory
  | AppFile
  | AppChatMessage;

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

  async add<T extends DbRecord>(
    collection: Collection,
    data: Partial<T>
  ): Promise<string> {
    const path = collectionPath(collection);
    const newRef = push(ref(db as any, path));
    const record = makeRecord(newRef.key!, data);
    await set(newRef, record);
    return newRef.key!;
  }

  async set<T extends DbRecord>(
    collection: Collection,
    id: string,
    data: Partial<T>
  ): Promise<void> {
    const path = recordPath(collection, id);
    await set(ref(db as any, path), makeRecord(id, data));
  }

  async update<T extends DbRecord>(
    collection: Collection,
    id: string,
    data: Partial<T>
  ): Promise<void> {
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

  async getOnce<T extends DbRecord>(
    collection: Collection,
    id: string
  ): Promise<T | null> {
    const path = recordPath(collection, id);
    const snapshot = await new Promise<DataSnapshot>((resolve, reject) => {
      const r = ref(db as any, path);
      const unsub = onValue(
        r,
        (snap) => {
          off(r, "value", unsub as any);
          resolve(snap);
        },
        (err) => reject(err),
        { onlyOnce: true }
      );
    });
    if (!snapshot.exists()) return null;
    return { id, ...snapshot.val() } as T;
  }

  async setFile(
    fileId: string,
    name: string,
    type: string,
    size: number,
    dataUrl: string
  ): Promise<void> {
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
    const snapshot = await new Promise<DataSnapshot>((resolve, reject) => {
      const r = ref(db as any, path);
      const unsub = onValue(
        r,
        (snap) => {
          off(r, "value", unsub as any);
          resolve(snap);
        },
        (err) => reject(err),
        { onlyOnce: true }
      );
    });
    if (!snapshot.exists()) return null;
    return { id: fileId, ...snapshot.val() } as AppFile;
  }

  async removeFile(fileId: string): Promise<void> {
    const path = `${DB_ROOT}/files/${fileId}`;
    await remove(ref(db as any, path));
  }
}

function id(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

export const dbService = new DatabaseService();
export { COLLECTIONS };
export type { Collection };
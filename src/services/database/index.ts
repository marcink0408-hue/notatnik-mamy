import {
  listenToPath,
  pushValue,
  setValue,
  updateValue,
  removeValue,
  ref,
  onValue,
  off,
} from "../firebase/database";
import { getCurrentUser } from "../firebase/auth";

const COLLECTIONS = [
  "notes",
  "receipts",
  "documents",
  "media",
  "income",
  "settings",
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
  storagePath?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppDocument {
  id: string;
  name: string;
  type: string;
  date: string;
  warrantyEnd?: string;
  description?: string;
  fileUrl?: string;
  storagePath?: string;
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
  fileUrl?: string;
  storagePath?: string;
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

export interface AppSettings {
  aiProvider?: string;
  aiApiKey?: string;
  aiModel?: string;
  aiEndpoint?: string;
  updatedAt?: string;
}

type DbRecord =
  | AppNote
  | AppReceipt
  | AppDocument
  | AppMedia
  | AppIncome
  | AppSettings;

function userPath(collection: Collection): string {
  const user = getCurrentUser();
  if (!user) throw new Error("UĹĽytkownik nie jest zalogowany");
  return `users/${user.uid}/${collection}`;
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

  /**
   * NasĹ‚uchuje kolekcji w czasie rzeczywistym i wywoĹ‚uje callback z listÄ… rekordĂłw.
   */
  subscribe<T extends DbRecord>(
    collection: Collection,
    callback: (records: T[]) => void
  ): () => void {
    const path = userPath(collection);
    const unsubscribe = listenToPath(path, (snapshot: any) => {
      const data = snapshot.val() ?? {};
      const records: T[] = Object.entries(data).map(([key, val]: any) => ({
        id: key,
        ...val,
      }) as T[]);
      records.sort((a, b) => {
        const da = a.updatedAt || a.createdAt || "";
        const db = b.updatedAt || b.createdAt || "";
        return db.localeCompare(da);
      });
      callback(records);
    });
    this.listeners.set(path, unsubscribe);
    return unsubscribe;
  }

  /**
   * OdpiÄ™cie wszystkich listenerĂłw.
   */
  unsubscribeAll(): void {
    this.listeners.forEach((unsub) => unsub());
    this.listeners.clear();
  }

  async add<T extends DbRecord>(
    collection: Collection,
    data: Partial<T>
  ): Promise<string> {
    const path = userPath(collection);
    const newRef = pushValue(path, makeRecord(id(), data));
    const refObj = await newRef;
    return refObj.key;
  }

  async set<T extends DbRecord>(
    collection: Collection,
    id: string,
    data: Partial<T>
  ): Promise<void> {
    const path = `${userPath(collection)}/${id}`;
    await setValue(path, makeRecord(id, data));
  }

  async update<T extends DbRecord>(
    collection: Collection,
    id: string,
    data: Partial<T>
  ): Promise<void> {
    const path = `${userPath(collection)}/${id}`;
    await updateValue(path, { ...data, updatedAt: new Date().toISOString() });
  }

  async remove(collection: Collection, id: string): Promise<void> {
    const path = `${userPath(collection)}/${id}`;
    await removeValue(path);
  }

  async getOnce<T extends DbRecord>(collection: Collection, id: string): Promise<T | null> {
    const path = `${userPath(collection)}/${id}`;
    const snapshot = await import("../firebase/database").then(({ getValueOnce }) =>
      getValueOnce(path)
    );
    if (!snapshot || !snapshot.exists()) return null;
    return { id, ...snapshot.val() } as T;
  }
}

function id(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

export const dbService = new DatabaseService();
export { COLLECTIONS };



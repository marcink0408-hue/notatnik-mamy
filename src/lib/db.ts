// Notatnik Mamy – warstwa dostępu do danych (db.ts).
// Wszystkie zapisy przechodzą przez ten moduł (try/catch, komunikaty po polsku).
// Źródła: Firebase Realtime Database (online) lub localStorage (tylko po kliknięciu "Pracuj lokalnie").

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
import { db, DB_ROOT } from "@/services/firebase/config";
import type {
  EntityKind,
  StoredEntity,
  ChangelogAction,
} from "./types";

export type { EntityKind };

export type StorageMode = "online" | "local" | "unavailable";

const NOW = () => new Date().toISOString();

export const COLLECTIONS: Record<EntityKind, string> = {
  transactions: "transactions",
  documents: "documents",
  receiptItems: "receiptItems",
  templates: "templates",
  obligations: "obligations",
  warranties: "warranties",
  aliases: "aliases",
  ocrStoreTemplates: "ocrStoreTemplates",
  budgetSnapshots: "budgetSnapshots",
  changelog: "changelog",
};

function collectionPath(kind: EntityKind): string {
  return `${DB_ROOT}/${COLLECTIONS[kind]}`;
}

function recordPath(kind: EntityKind, id: string): string {
  return `${collectionPath(kind)}/${id}`;
}

// Firebase Realtime Database nie akceptuje wartości undefined, także
// wewnątrz zagnieżdżonych obiektów i tablic. Usuwamy je centralnie przed zapisem.
function removeUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => item === undefined ? null : removeUndefined(item)) as T;
  }
  if (value !== null && typeof value === "object") {
    const cleaned: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (nested !== undefined) cleaned[key] = removeUndefined(nested);
    }
    return cleaned as T;
  }
  return value;
}

function makeRecord<T extends StoredEntity>(id: string, data: Partial<T> & Record<string, any>): T {
  const now = NOW();
  return removeUndefined({
    id,
    createdAt: now,
    updatedAt: now,
    ...data,
  }) as T;
}

function touchRecord<T extends StoredEntity>(data: Partial<T> & Record<string, any>): Partial<T> & Record<string, any> {
  return removeUndefined({ ...data, updatedAt: NOW() });
}

// ---------- Firebase availability ----------
let firebaseAvailable: boolean | null = null;
let firebaseErrorReason: string | null = null;

export function checkFirebaseAvailability(): { available: boolean; reason: string | null } {
  if (firebaseAvailable !== null) {
    return { available: firebaseAvailable, reason: firebaseErrorReason };
  }
  const required = [
    "VITE_FIREBASE_API_KEY",
    "VITE_FIREBASE_DATABASE_URL",
    "VITE_FIREBASE_PROJECT_ID",
  ];
  const missing = required.filter((k) => !import.meta.env[k]);
  if (missing.length > 0) {
    firebaseAvailable = false;
    firebaseErrorReason = `Brak zmiennych: ${missing.join(", ")}`;
    return { available: false, reason: firebaseErrorReason };
  }
  try {
    firebaseAvailable = true;
    firebaseErrorReason = null;
    return { available: true, reason: null };
  } catch (e: any) {
    firebaseAvailable = false;
    firebaseErrorReason = e?.message || "Błąd inicjalizacji Firebase";
    return { available: false, reason: firebaseErrorReason };
  }
}

export function setFirebaseError(reason: string) {
  firebaseAvailable = false;
  firebaseErrorReason = reason;
}

export function getFirebaseErrorReason(): string | null {
  return firebaseErrorReason;
}

// ---------- localStorage fallback (tylko tryb lokalny) ----------
const LS_PREFIX = "notatnik_local_";

function lsPath(kind: EntityKind): string {
  return `${LS_PREFIX}${kind}`;
}

function lsRead<T extends StoredEntity>(kind: EntityKind): T[] {
  try {
    const raw = localStorage.getItem(lsPath(kind));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function lsWrite<T extends StoredEntity>(kind: EntityKind, items: T[]): void {
  localStorage.setItem(lsPath(kind), JSON.stringify(items));
}

function lsFind<T extends StoredEntity>(kind: EntityKind, id: string): T | undefined {
  return lsRead<T>(kind).find((i) => i.id === id);
}

// ---------- Changelog ----------
function addChangelogEntryLocal(kind: EntityKind, rekordId: string, typ: string, akcja: ChangelogAction, opis: string): void {
  const items = lsRead<ChangelogEntryLocal>("changelog");
  const newId = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  lsWrite("changelog", [...items, { id: newId, createdAt: NOW(), updatedAt: NOW(), rekordId, typ, akcja, czas: NOW(), opis }]);
}

interface ChangelogEntryLocal extends StoredEntity {
  rekordId: string;
  typ: string;
  akcja: ChangelogAction;
  czas: string;
  opis: string;
}

// ---------- Storage mode ----------
let storageMode: StorageMode = "online";

export function currentMode(): StorageMode {
  return storageMode;
}

export function setStorageMode(mode: StorageMode): void {
  storageMode = mode;
}

// ---------- Toast ----------
type Toast = { id: string; message: string; type: "success" | "error" | "warning" };
let toasts: Toast[] = [];
let toastListeners: Array<(t: Toast[]) => void> = [];

export function subscribeToasts(fn: (t: Toast[]) => void): () => void {
  toastListeners.push(fn);
  fn(toasts);
  return () => {
    toastListeners = toastListeners.filter((f) => f !== fn);
  };
}

function toast(message: string, type: Toast["type"] = "error"): void {
  const t: Toast = { id: Date.now().toString(36), message, type };
  toasts = [t, ...toasts].slice(0, 10);
  toastListeners.forEach((f) => f(toasts));
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id);
    toastListeners.forEach((f) => f(toasts));
  }, 5000);
}

export function successToast(message: string): void {
  toast(message, "success");
}
export function errorToast(message: string): void {
  toast(message, "error");
}

// ---------- DbService (część 1: subskrypcje) ----------
export class DbService {
  private listeners: Map<string, () => void> = new Map();

  subscribe<T extends StoredEntity>(
    kind: EntityKind,
    callback: (records: T[]) => void
  ): () => void {
    const path = collectionPath(kind);
    let unsub: (() => void) | null = null;

    if (currentMode() === "local") {
      const tick = () => {
        callback(lsRead(kind) as T[]);
      };
      tick();
      const interval = setInterval(tick, 2000);
      window.addEventListener("storage", tick);
      unsub = () => {
        clearInterval(interval);
        window.removeEventListener("storage", tick);
      };
      this.listeners.set(path, unsub);
      return unsub;
    }

    const availability = checkFirebaseAvailability();
    if (!availability.available) {
      callback([]);
      return () => {};
    }

    const r = ref(db, path);
    const unsubscribe = onValue(r, (snapshot: DataSnapshot) => {
      const data = snapshot.val() ?? {};
      const records: T[] = Object.entries(data)
        .map(([key, val]: any) => ({ id: key, ...val })) as T[];
      records.sort(
        (a, b) =>
          String(b.updatedAt || b.createdAt || "").localeCompare(
            String(a.updatedAt || a.createdAt || "")
          )
      );
      // pomiń niekompletne stare rekordy, które wywracały Analizę
      callback(kind === "transactions" ? records.filter((r: any) => typeof r.data === "string" && r.kierunek) : records);
    });
    unsub = () => off(r, "value", unsubscribe as any);
    this.listeners.set(path, unsub);
    return unsub;
  }

  unsubscribeAll(): void {
    this.listeners.forEach((unsub) => unsub());
    this.listeners.clear();
  }

  private async addChangelog(kind: EntityKind, id: string, typ: string, akcja: ChangelogAction, opis: string): Promise<void> {
    if (currentMode() === "local") {
      const items = lsRead<ChangelogEntryLocal>("changelog");
      const newId = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
      lsWrite("changelog", [...items, { id: newId, createdAt: NOW(), updatedAt: NOW(), rekordId: id, typ, akcja, czas: NOW(), opis }]);
      return;
    }
    const availability = checkFirebaseAvailability();
    if (!availability.available) return;
    try {
      const newRef = push(ref(db, collectionPath("changelog")));
      await set(newRef, {
        id: newRef.key!,
        createdAt: NOW(),
        updatedAt: NOW(),
        rekordId: id,
        typ,
        akcja,
        czas: NOW(),
        opis,
      });
    } catch (e: any) {
      if (e?.code === "permission_denied") setFirebaseError("permission_denied");
    }
  }

  async add<T extends StoredEntity>(kind: EntityKind, data: Partial<T> & Record<string, any>): Promise<string> {
    const availability = checkFirebaseAvailability();
    if (!availability.available && currentMode() !== "local") {
      throw new Error(firebaseErrorReason || "Baza online niedostępna");
    }
    let id: string;
    if (currentMode() === "local") {
      const items = lsRead<T>(kind);
      id = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
      const record = makeRecord(id, data);
      lsWrite(kind, [...items, record]);
    } else {
      const newRef = push(ref(db, collectionPath(kind)));
      id = newRef.key!;
      const record = makeRecord(id, data);
      try {
        await set(newRef, record);
      } catch (e: any) {
        if (e?.code === "permission_denied") setFirebaseError("permission_denied");
        throw e;
      }
    }
    await this.addChangelog(kind, id, kind, "utworzono", `Utworzono rekord ${id}`);
    successToast("Zapisano rekord");
    return id;
  }

  async set<T extends StoredEntity>(kind: EntityKind, id: string, data: Partial<T> & Record<string, any>): Promise<void> {
    const availability = checkFirebaseAvailability();
    if (!availability.available && currentMode() !== "local") {
      throw new Error(firebaseErrorReason || "Baza online niedostępna");
    }
    const record = touchRecord<T>(data);
    if (currentMode() === "local") {
      const items = lsRead<T>(kind);
      const idx = items.findIndex((i) => i.id === id);
      if (idx >= 0) {
        items[idx] = { ...items[idx], ...record, id, updatedAt: NOW() };
        lsWrite(kind, items);
      } else {
        lsWrite(kind, [...items, makeRecord(id, data)]);
      }
    } else {
      try {
        await update(ref(db, recordPath(kind, id)), record);
      } catch (e: any) {
        if (e?.code === "permission_denied") setFirebaseError("permission_denied");
        throw e;
      }
    }
    await this.addChangelog(kind, id, kind, "zaktualizowano", `Zaktualizowano rekord ${id}`);
    successToast("Zapisano zmiany");
  }

  async update<T extends StoredEntity>(kind: EntityKind, id: string, data: Partial<T>): Promise<void> {
    return this.set(kind, id, data);
  }

  async remove(kind: EntityKind, id: string): Promise<void> {
    const availability = checkFirebaseAvailability();
    if (!availability.available && currentMode() !== "local") {
      throw new Error(firebaseErrorReason || "Baza online niedostępna");
    }
    if (currentMode() === "local") {
      const items = lsRead<any>(kind);
      lsWrite(kind, items.filter((i) => i.id !== id));
    } else {
      try {
        await remove(ref(db, recordPath(kind, id)));
      } catch (e: any) {
        if (e?.code === "permission_denied") setFirebaseError("permission_denied");
        throw e;
      }
    }
    await this.addChangelog(kind, id, kind, "usunieto", `Usunięto rekord ${id}`);
    successToast("Usunięto rekord");
  }

  async getOnce<T extends StoredEntity>(kind: EntityKind, id: string): Promise<T | null> {
    if (currentMode() === "local") {
      const item = lsFind<T>(kind, id);
      return item || null;
    }
    const availability = checkFirebaseAvailability();
    if (!availability.available) return null;
    try {
      const snapshot = await get(ref(db, recordPath(kind, id)));
      if (!snapshot.exists()) return null;
      return { id, ...snapshot.val() } as T;
    } catch {
      return null;
    }
  }

  async removeRelated(kind: EntityKind, id: string, relatedKinds: EntityKind[]): Promise<{ removed: number; kept: number }> {
    let removed = 0;
    let kept = 0;
    for (const rKind of relatedKinds) {
      const items: any[] = currentMode() === "local" ? lsRead<any>(rKind)
        : Object.entries((await get(ref(db, collectionPath(rKind)))).val() ?? {}).map(([key, val]: any) => ({ ...val, id: key }));
      const toRemove = items.filter((i: any) => i.documentId === id || i.transactionId === id || i.templateId === id || i.obligationId === id);
      for (const item of toRemove) {
        await this.remove(rKind, item.id);
        removed += 1;
      }
      kept += items.length - toRemove.length;
    }
    return { removed, kept };
  }
}

export const dbService = new DbService();

// ---------- Eksport/import JSON ----------
export function exportAllData(): Record<string, any[]> {
  const out: Record<string, any[]> = {};
  for (const kind of Object.keys(COLLECTIONS) as EntityKind[]) {
    out[kind] = currentMode() === "local" ? lsRead(kind) : [];
  }
  return out;
}

export async function exportAllDataOnline(): Promise<Record<string, any[]>> {
  const out: Record<string, any[]> = {};
  for (const kind of Object.keys(COLLECTIONS) as EntityKind[]) {
    const availability = checkFirebaseAvailability();
    if (!availability.available) {
      out[kind] = [];
      continue;
    }
    try {
      const snapshot = await get(ref(db, collectionPath(kind)));
      const data = snapshot.val() ?? {};
      out[kind] = Object.entries(data).map(([key, val]: any) => ({ id: key, ...val }));
    } catch {
      out[kind] = [];
    }
  }
  return out;
}

export function importJsonDataLocal(kind: EntityKind, items: any[]): void {
  if (currentMode() === "local") {
    lsWrite(kind, items.map((it, i) => makeRecord(it.id || Date.now().toString(36) + i, it)));
  }
}

export async function importJsonDataOnline(kind: EntityKind, items: any[]): Promise<void> {
  const availability = checkFirebaseAvailability();
  if (!availability.available) throw new Error(firebaseErrorReason || "Baza online niedostępna");
  const path = collectionPath(kind);
  await set(ref(db, path), {});
  for (const it of items) {
    await set(ref(db, `${path}/${it.id || Date.now().toString(36)}`), it);
  }
}

// Walidacja schematu danych importowanych
export function validateImportSchema(data: any): { valid: boolean; counts: Record<string, number>; errors: string[] } {
  const errors: string[] = [];
  const counts: Record<string, number> = {};
  const expectedKinds: EntityKind[] = Object.keys(COLLECTIONS) as EntityKind[];

  for (const kind of expectedKinds) {
    const arr = data[kind];
    if (arr === undefined) {
      errors.push(`Brak kolekcji: ${kind}`);
      counts[kind] = 0;
    } else if (!Array.isArray(arr)) {
      errors.push(`Kolekcja ${kind} nie jest tablicą`);
      counts[kind] = 0;
    } else {
      counts[kind] = arr.length;
    }
  }

  return { valid: errors.length === 0, counts, errors };
}
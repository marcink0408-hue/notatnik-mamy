import {
  getDatabase,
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
import { db } from "./config";

export function getDbInstance(): any {
  return db;
}

export type DbListener = (snapshot: DataSnapshot) => void;

/**
 * Nasłuchuje zmiany pod wskazaną ścieżką w Realtime Database.
 * Zwraca funkcję odpięcia listenera.
 */
export function listenToPath(
  path: string,
  callback: DbListener
): () => void {
  const db = getDbInstance();
  const r = ref(db, path);
  const unsubscribe = onValue(r, (snapshot) => {
    callback(snapshot);
  });
  return () => {
    off(r, "value", unsubscribe as any);
  };
}

/**
 * Zapisuje cały obiekt (set). Nadpisuje istniejące dane pod ścieżką.
 */
export function setValue(path: string, data: any): Promise<void> {
  const db = getDbInstance();
  return set(ref(db, path), data);
}

/**
 * Aktualizuje pola istniejącego obiektu (update).
 */
export function updateValue(path: string, data: any): Promise<void> {
  const db = getDbInstance();
  return update(ref(db, path), data);
}

/**
 * Dodaje nowy rekord z wygenerowanym kluczem (push).
 * Zwraca referencję do nowego rekordu (z .key).
 */
export function pushValue(path: string, data: any): Promise<any> {
  const db = getDbInstance();
  const newRef = push(ref(db, path));
  return set(newRef, data).then(() => newRef);
}

/**
 * Usuwa rekord pod ścieżką.
 */
export function removeValue(path: string): Promise<void> {
  const db = getDbInstance();
  return remove(ref(db, path));
}

/**
 * Odczytuje pojedynczą wartość raz (razowe pobranie).
 * Używa get() zamiast onValue()+off(), aby uniknąć TDZ
 * i nieprawidłowego odwoływania się do unsubscribe przedinicjalizowanemu.
 */
export function getValueOnce(path: string): Promise<DataSnapshot | null> {
  const db = getDbInstance();
  return get(ref(db, path)).then((snapshot) => {
    if (!snapshot.exists()) return null;
    return snapshot;
  });
}

export { db, ref, push, set, update, remove, onValue, off, get };

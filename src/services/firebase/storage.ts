import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
  deleteObject,
  type Reference,
} from "firebase/storage";
import { getFirebaseApp } from "./config";

let storageInstance: any = null;

export function getStorageInstance(): any {
  if (!storageInstance) {
    storageInstance = getStorage(getFirebaseApp());
  }
  return storageInstance;
}

/**
 * Przesyła plik do Firebase Storage pod wskazaną ścieżkę.
 * Zwraca pobieralny URL pliku.
 */
export async function uploadFile(
  path: string,
  file: File
): Promise<{ url: string; path: string; size: number; name: string }> {
  const storage = getStorageInstance();
  const r: Reference = storageRef(storage, path);
  const snapshot = await uploadBytes(r, file);
  const url = await getDownloadURL(snapshot.ref);
  return {
    url,
    path: snapshot.ref.fullPath,
    size: file.size,
    name: file.name,
  };
}

/**
 * Usuwa plik z Firebase Storage.
 */
export async function deleteFile(path: string): Promise<void> {
  const storage = getStorageInstance();
  const r: Reference = storageRef(storage, path);
  await deleteObject(r);
}

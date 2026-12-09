import {
  uploadFile as firebaseUploadFile,
  deleteFile as firebaseDeleteFile,
} from "./firebase/storage";

export async function uploadUserFile(
  userId: string,
  collection: string,
  file: File
): Promise<{ url: string; path: string; size: number; name: string }> {
  const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
  const timestamp = Date.now();
  const path = `users/${userId}/${collection}/${timestamp}_${safeName}`;
  return firebaseUploadFile(path, file);
}

export async function removeUserFile(path: string): Promise<void> {
  await firebaseDeleteFile(path);
}

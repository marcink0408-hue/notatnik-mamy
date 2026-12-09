import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  type User,
} from "firebase/auth";
import { getFirebaseApp } from "./config";

let authInstance: any = null;

export function getAuthInstance(): any {
  if (!authInstance) {
    authInstance = getAuth(getFirebaseApp());
  }
  return authInstance;
}

export const googleProvider = new GoogleAuthProvider();

export async function signInWithGoogle(): Promise<User | null> {
  const auth = getAuthInstance();
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user ?? null;
  } catch (error: any) {
    console.error("Błąd logowania Google:", error);
    throw error;
  }
}

export async function signOutUser(): Promise<void> {
  const auth = getAuthInstance();
  await signOut(auth);
}

export function onAuthStateChange(callback: (user: User | null) => void): () => void {
  const auth = getAuthInstance();
  return onAuthStateChanged(auth, (user) => callback(user ?? null));
}

export function getCurrentUser(): User | null {
  const auth = getAuthInstance();
  return auth.currentUser ?? null;
}

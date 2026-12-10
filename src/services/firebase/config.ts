import { initializeApp, type FirebaseOptions } from "firebase/app";
import { getDatabase } from "firebase/database";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  browserLocalPersistence,
  setPersistence,
  type User,
} from "firebase/auth";

const requiredEnv: Record<string, string | undefined> = {
  VITE_FIREBASE_API_KEY: import.meta.env.VITE_FIREBASE_API_KEY,
  VITE_FIREBASE_AUTH_DOMAIN: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  VITE_FIREBASE_DATABASE_URL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  VITE_FIREBASE_PROJECT_ID: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  VITE_FIREBASE_STORAGE_BUCKET: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  VITE_FIREBASE_MESSAGING_SENDER_ID:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  VITE_FIREBASE_APP_ID: import.meta.env.VITE_FIREBASE_APP_ID,
};

const missing = Object.entries(requiredEnv)
  .filter(
    ([, value]) =>
      !value ||
      value.includes("PLACEHOLDER") ||
      value.includes("twój") ||
      value.includes("Zastąp")
  )
  .map(([key]) => key);

if (missing.length > 0) {
  throw new Error(
    `Brak wymaganych zmiennych środowiskowych Firebase: ${missing.join(
      ", "
    )}. Skonfiguruj je w GitHub Secrets (Settings → Secrets and variables → Actions) lub w pliku .env dla developmentu. Nie używaj wartości zastępczych.`
  );
}

const firebaseConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY!,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN!,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL!,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID!,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET!,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID!,
  appId: import.meta.env.VITE_FIREBASE_APP_ID!,
};

// Jedno centralne źródło inicjalizacji Firebase – gotowe przed pierwszym
// odczytem/zapisem w bazie i przed uruchomieniem migracji.
export const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
export const DB_ROOT = "notatnik_mamy";

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// Sesja jest pamiętana w przeglądarce (localStorage) – przy kolejnym wejściu
// użytkownik jest automatycznie przywracany przez onAuthStateChanged.
setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn("Nie można ustawić trwałości sesji Firebase Auth:", err);
});

export { firebaseConfig, signInWithPopup, signOut, onAuthStateChanged };
export type { User };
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

const firebaseConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyPLACEHOLDER",
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    "marin-dom.firebaseapp.com",
  databaseURL:
    import.meta.env.VITE_FIREBASE_DATABASE_URL ||
    "https://marin-dom-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "marin-dom",
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "marin-dom.appspot.com",
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "123456789",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:123456789:web:abcdef",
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
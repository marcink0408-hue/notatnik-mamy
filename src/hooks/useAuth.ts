import { useState, useEffect, useCallback } from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { auth, googleProvider } from "../services/firebase/config";

export interface AuthState {
  user: User | null;
  loading: boolean;
  error: string | null;
  isAuthenticated: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

export function useAuth(): AuthState {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      try {
        setUser(u);
        setLoading(false);

        if (u) {
          // Opcjonalna kontrola po stronie klienta: tylko adres właściciela
          // może korzystać z aplikacji. Prawdziwe zabezpieczenie to reguły
          // Firebase Realtime Database (database.rules.json).
          const ownerEmail = import.meta.env.VITE_OWNER_EMAIL;
          if (ownerEmail && u.email !== ownerEmail) {
            signOut(auth).catch(() => {});
            setError("Nieuprawnione konto. Aplikacja jest prywatna – dostęp tylko dla właściciela.");
            return;
          }
        }
        setError(null);
      } catch (err) {
        setLoading(false);
        setError(err?.message || "Błąd inicjalizacji uwierzytelniania");
      }
    });
    return () => unsub();
  }, []);

  const login = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      const message = mapAuthError(err);
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setError(null);
    try {
      await signOut(auth);
    } catch (err: any) {
      const message = err?.message || "Błąd wylogowania";
      setError(message);
      throw new Error(message);
    }
  }, []);

  return {
    user,
    loading,
    error,
    isAuthenticated: !!user,
    login,
    logout,
  };
}

function mapAuthError(err: any): string {
  const code = err?.code;
  if (code === "auth/popup-closed-by-user") {
    return "Logowanie przerwane – okno Google zostało zamknięte. Spróbuj ponownie.";
  }
  if (code === "auth/popup-blocked") {
    return "Przeglądarka zablokowała wyskakujące okno logowania. Zezwól na wyskakujące okna dla tej strony.";
  }
  if (code === "auth/network-request-failed") {
    return "Brak połączenia z internetem. Sprawdź sieć i spróbuj ponownie.";
  }
  if (code === "auth/operation-not-supported-this-environment") {
    return "Logowanie Google nie jest włączone w projekcie Firebase (Authentication → Google).";
  }
  if (code === "auth/unauthorized-domain") {
    return "Ta domena nie jest dodana do Authorized domains w Firebase Console.";
  }
  if (code === "auth/invalid-credential") {
    return "Nieprawidłowe dane konta Google.";
  }
  return err?.message || "Nieznany błąd logowania.";
}
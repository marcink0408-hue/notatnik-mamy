import { useState, useEffect, useCallback } from "react";
import {
  onAuthStateChanged,
  signInWithCustomToken,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { auth, googleProvider } from "../services/firebase/config";
import { ssoClient } from "../services/sso";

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
          // Tylko właściciel konta z zweryfikowanym e-mailem może korzystać z aplikacji.
          const ownerEmail = import.meta.env.VITE_OWNER_EMAIL || 'marcink0408@gmail.com';
          if (u.email !== ownerEmail || u.email_verified !== true) {
            signOut(auth).catch(() => {});
            setError("Nieuprawnione konto. Aplikacja jest prywatna – dostęp tylko dla właściciela z zweryfikowanym e-mailem.");
            return;
          }
        }
        setError(null);
      } catch (err) {
        setLoading(false);
        setError(err?.message || "Błąd inicjalizacji uwierzytelniania");
      }
    });

    // SSO działa automatycznie przez Firebase Auth IndexedDB (ten sam origin,
    // ten sam projekt Firebase `marcin-dom`). Przy wejściu do każdej aplikacji
    // onAuthStateChanged przywraca sesję – nie ma potrzeby wywoływania backendu
    // ani ciasteczek cross-origin. Backend SSO jest używany wyłącznie do
    // globalnego wylogowania (revokeRefreshTokens we wszystkich projektach).
    return () => unsub();
  }, []);

  const login = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      // Po zalogowaniu przez Google, ustanów sesję SSO w backendzie (idToken).
      // Używane do globalnego wylogowania z całego ekosystemu (revokeRefreshTokens).
      try {
        const token = await auth.currentUser?.getIdToken();
        if (token) {
          await ssoClient.loginWithIdToken(token);
        }
      } catch {}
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
      // Globalne wylogowanie z całego ekosystemu: backend unieważnia refresh tokens
      // we wszystkich projektach Firebase, a następnie czyszczona jest lokalna sesja.
      try { await ssoClient.logout(() => auth.currentUser?.getIdToken()); } catch {}
      await signOut(auth);
    } catch (err: any) {
      const message = err?.message || "Błąd wylogowania";
      setError(message);
      throw new Error(message);
    }
  }, []);

  const ownerEmail = import.meta.env.VITE_OWNER_EMAIL || 'marcink0408@gmail.com';
  return {
    user,
    loading,
    error,
    isAuthenticated: !!user && user.email === ownerEmail,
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
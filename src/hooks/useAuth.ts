import { useEffect, useState, useCallback } from "react";
import {
  onAuthStateChange,
  signInWithGoogle,
  signOutUser,
  getCurrentUser,
} from "../services/firebase/auth";

export function useAuth() {
  const [user, setUser] = useState(getCurrentUser());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChange((u) => {
      setUser(u);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const login = useCallback(() => signInWithGoogle(), []);
  const logout = useCallback(() => signOutUser(), []);

  return { user, loading, login, logout, isAuthenticated: !!user };
}

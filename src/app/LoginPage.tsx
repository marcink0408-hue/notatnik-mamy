import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { signInWithGoogle } from "../services/firebase/auth";

export default function LoginPage({ onLogin }: { onLogin: () => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      await onLogin();
    } catch (err: any) {
      setError(
        err?.message || "Nie udało się zalogować przez Google. Spróbuj ponownie."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#FFF5E4] to-[#FFE3B3] p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border-4 border-[#FFD599] shadow-[0_25px_30px_rgba(0,0,0,0.25)] p-8 text-center">
        <div className="relative inline-block mb-6">
          <div className="absolute -top-3 -left-3 w-8 h-8 bg-[#E91E63] rounded-full flex items-center justify-center">
            <span className="text-[10px] font-bold">!</span>
          </div>
          <img
            src="/notatnik-mamy/notes.png"
            alt="Notatnik Mamy"
            className="w-20 h-20 rounded-2xl shadow-lg border-2 border-[#5B2C8E]"
          />
        </div>
        <h1 className="font-head font-black text-3xl text-[#5B2C8E] mb-2">
          Notatnik Mamy
        </h1>
        <p className="text-[#8E6BC2] mb-8">
          Zaloguj się, aby uzyskać dostęp do swoich notatek, paragonów i
          dokumentów.
        </p>

        {error && (
          <div className="bg-[#FEE2E2] border border-[#F87171] text-[#991B1B] rounded-xl px-4 py-3 mb-6 text-sm">
            {error}
          </div>
        )}

        <button
          onClick={handleLogin}
          disabled={loading}
          className="w-full bg-gradient-to-r from-[#5B2C8E] to-[#7B1FA2] text-white font-head font-bold text-lg py-4 rounded-2xl shadow-[0_6px_0_#3A1862] active:shadow-[0_2px_0_#3A1862] active:translate-y-[2px] transition-all disabled:opacity-60"
        >
          {loading ? "Ładowanie…" : "Zaloguj przez Google"}
        </button>

        <p className="mt-6 text-xs text-[#C49DD9]">
          Twoje dane są przechowywane w Firebase Realtime Database pod Twoim
          kontem Google.
        </p>
      </div>
    </div>
  );
}

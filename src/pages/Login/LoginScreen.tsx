import { useState } from "react";
import Button from "../../components/ui/Button";

export default function LoginScreen({
  onLogin,
  error,
}: {
  onLogin: () => Promise<void>;
  error: string | null;
}) {
  const [loggingIn, setLoggingIn] = useState(false);

  const handleGoogleLogin = async () => {
    setLoggingIn(true);
    try {
      await onLogin();
    } catch {
      // błąd został już ustawiony przez useAuth (mapAuthError)
    } finally {
      setLoggingIn(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#6A1B9A] to-[#5B2C8E] p-4">
      <div className="max-w-sm w-full">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-xl border-2 border-[#FFD700] bg-[#FFF5E4] mx-auto mb-4 shadow-lg">
            <span className="text-[#6A1B9A] font-black text-3xl">M</span>
          </div>
          <h1 className="font-head font-black text-3xl text-white text-shadow-[2px_2px_0_#000] mb-2">
            MARCIN DOM
          </h1>
          <p className="text-[#FFD700]/90 text-sm">
            Prywatny notatnik rodziny – zaloguj się kontem Google
          </p>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-xl border border-[#FFD700]/40">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-[#FEE2E2] border border-[#F87171] text-[#991B1B] text-sm">
              {error}
            </div>
          )}
          <Button
            variant="primary"
            onClick={handleGoogleLogin}
            disabled={loggingIn}
            className="w-full py-3 text-base font-head"
          >
            {loggingIn ? "Logowanie przez Google…" : "Zaloguj przez Google"}
          </Button>
          <p className="mt-4 text-center text-xs text-[#666]">
            Sesja jest pamiętana – przy następnej wizycie otworzysz Pulpit
            bezpośrednio. Wylogujesz się w Ustawieniach.
          </p>
        </div>
      </div>
    </div>
  );
}

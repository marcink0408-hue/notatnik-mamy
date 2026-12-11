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
    <div className="min-h-screen flex items-center justify-center bg-body p-4">
      <div className="max-w-sm w-full">
        <div className="text-center mb-lg">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-lg border border-color bg-card mx-auto mb-md shadow-card">
            <span className="text-primary font-black text-3xl">M</span>
          </div>
          <h1 className="font-head font-black text-2xl text-primary mb-xs">
            MARCIN DOM
          </h1>
          <p className="text-muted text-sm">
            Prywatny notatnik rodziny – zaloguj się kontem Google
          </p>
        </div>

        <div className="bg-card rounded-xl p-lg shadow-lg border border-color">
          {error && (
            <div className="alert alert-error mb-lg">
              <div className="alert-body">
                <p className="alert-title">Błąd logowania</p>
                <p>{error}</p>
              </div>
            </div>
          )}
          <Button
            variant="primary"
            onClick={handleGoogleLogin}
            disabled={loggingIn}
            className="w-full py-sm text-base font-head"
          >
            {loggingIn ? "Logowanie przez Google…" : "Zaloguj przez Google"}
          </Button>
          <p className="mt-md text-center text-xs text-muted">
            Sesja jest pamiętana – przy następnej wizycie otworzysz Pulpit
            bezpośrednio. Wylogujesz się w Ustawieniach.
          </p>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { HashRouter, Routes, Route } from "react-router-dom";
import Dashboard from "../pages/Dashboard/Dashboard";
import NotesPage from "../pages/Notes/Notes";
import ReceiptsPage from "../pages/Receipts/Receipts";
import DocumentsPage from "../pages/Documents/Documents";
import MediaPage from "../pages/Media/Media";
import IncomePage from "../pages/Income/Income";
import SummaryPage from "../pages/Summary/Summary";
import BudgetPage from "../pages/Budget/Budget";
import AnalysisPage from "../pages/Analysis/Analysis";
import SavingsPage from "../pages/Savings/Savings";
import CalendarPage from "../pages/Calendar/Calendar";
import SettingsPage from "../pages/Settings/Settings";
import LoginScreen from "../pages/Login/LoginScreen";
import { DataProvider } from "../data/DataContext";
import { runMigration, hasLegacyData } from "../utils/migration";
import SyncIndicator from "../components/layout/SyncIndicator";
import Header from "../components/layout/Header";
import { ensureDefaultCategories } from "../utils/defaultCategories";
import { useAuth } from "../hooks/useAuth";

export default function App() {
  const { user, loading: authLoading, error: authError, login, logout } =
    useAuth();

  const [migrated, setMigrated] = useState(false);
  const [init, setInit] = useState(false);
  const [appError, setAppError] = useState<string | null>(null);

  // Firebase (db, auth) jest inicjalizowany przy imporcie modułu config –
  // zanim użykownik zostanie rozpoznany i przed jakimkolwiek odczytem bazy.
  // Migracja oraz odczyty danych uruchamiają się dopiero po potwierdzeniu
  // tożsamości użytkownika.
  useEffect(() => {
    if (!user) {
      setMigrated(false);
      setInit(false);
      setAppError(null);
      return;
    }

    const initializeApp = async () => {
      try {
        if (!migrated && hasLegacyData()) {
          try {
            const result = await runMigration();
            console.log("Migracja zakończona:", result);
          } catch (err: any) {
            const msg = err?.message || "Błąd migracji danych";
            if (msg.includes("permission_denied")) {
              setAppError(
                "Brak uprawnień do bazy danych. Upewnij się, że reguły Firebase Realtime Database zostały wdrożone w Firebase Console (Database → Realtime Database → Rules) i że Twój adres e-mail jest zgodny z właścicielem aplikacji."
              );
            } else {
              setAppError(`Migracja nie powiodła się: ${msg}`);
            }
          }
        }

        await ensureDefaultCategories();
        setInit(true);
      } catch (err) {
        setAppError(err?.message || "Błąd inicjalizacji MARCIN DOM");
        setInit(true);
      }
    };

    initializeApp();
  }, [user, migrated]);

  // Rozwiązywanie sesji Firebase (onAuthStateChanged) – aplikacja nie
  // pokazuje danych, zanim tożsamość użytkownika nie zostanie potwierdzona.
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA]">
        <div className="text-[#673AB7] font-bold text-xl animate-pulse">
          Inicjalizacja MARCIN DOM…
        </div>
      </div>
    );
  }

  // Użytkownik niezalogowany → ekran logowania MARCIN DOM.
  if (!user) {
    return <LoginScreen onLogin={login} error={authError} />;
  }

  return (
    <DataProvider>
      <HashRouter>
        <div className="min-h-screen bg-[#F8F9FA] text-[#374151]">
          <SyncIndicator />
          <Header onLogout={logout} />
          {appError && (
            <div className="mx-4 mb-2 p-3 rounded-lg bg-[#FEE2E2] border border-[#F87171] text-[#991B1B] text-sm">
              {appError}
            </div>
          )}
          <Routes>
            <Route path="/" element={<Dashboard user={user} />} />
            <Route path="/notatnik" element={<NotesPage user={user} />} />
            <Route path="/paragony" element={<ReceiptsPage user={user} />} />
            <Route path="/dokumenty" element={<DocumentsPage user={user} />} />
            <Route path="/media" element={<MediaPage user={user} />} />
            <Route path="/przychody" element={<IncomePage user={user} />} />
            <Route path="/podsumowanie" element={<SummaryPage user={user} />} />
            <Route path="/budzet" element={<BudgetPage user={user} />} />
            <Route path="/analiza" element={<AnalysisPage user={user} />} />
            <Route path="/oszczednosci" element={<SavingsPage user={user} />} />
            <Route path="/kalendarz" element={<CalendarPage user={user} />} />
            <Route
              path="/ustawienia"
              element={<SettingsPage user={user} onLogout={logout} />}
            />
            <Route path="*" element={<NavigateToHome />} />
          </Routes>
        </div>
      </HashRouter>
    </DataProvider>
  );
}

function NavigateToHome() {
  return null;
}
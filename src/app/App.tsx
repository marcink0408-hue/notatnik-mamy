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
import { DataProvider } from "../data/DataContext";
import { runMigration, hasLegacyData } from "../utils/migration";
import SyncIndicator from "../components/layout/SyncIndicator";
import { ensureDefaultCategories } from "../utils/defaultCategories";

export default function App() {
  const [migrated, setMigrated] = useState(false);
  const [init, setInit] = useState(false);

  useEffect(() => {
    const initializeApp = async () => {
      if (!migrated && hasLegacyData()) {
        try {
          const result = await runMigration();
          console.log("Migracja zakończona:", result);
        } catch (err) {
          console.warn("Migracja nie powiodła się:", err);
        }
        setMigrated(true);
      } else if (!migrated) {
        setMigrated(true);
      }

      await ensureDefaultCategories();
      setInit(true);
    };
    initializeApp();
  }, [migrated]);

  if (!init) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA]">
        <div className="text-[#673AB7] font-bold text-xl animate-pulse">
          Inicjalizacja Notatnika Mamy…
        </div>
      </div>
    );
  }

  return (
    <DataProvider>
      <HashRouter>
        <div className="min-h-screen bg-[#F8F9FA] text-[#374151]">
          <SyncIndicator />
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/notatnik" element={<NotesPage />} />
            <Route path="/paragony" element={<ReceiptsPage />} />
            <Route path="/dokumenty" element={<DocumentsPage />} />
            <Route path="/media" element={<MediaPage />} />
            <Route path="/przychody" element={<IncomePage />} />
            <Route path="/podsumowanie" element={<SummaryPage />} />
            <Route path="/budzet" element={<BudgetPage />} />
            <Route path="/analiza" element={<AnalysisPage />} />
            <Route path="/oszczednosci" element={<SavingsPage />} />
            <Route path="/kalendarz" element={<CalendarPage />} />
            <Route path="/ustawienia" element={<SettingsPage />} />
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
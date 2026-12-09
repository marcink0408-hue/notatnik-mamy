import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import LoginPage from "./LoginPage";
import Dashboard from "../pages/Dashboard/Dashboard";
import NotesPage from "../pages/Notes/Notes";
import ReceiptsPage from "../pages/Receipts/Receipts";
import DocumentsPage from "../pages/Documents/Documents";
import MediaPage from "../pages/Media/Media";
import IncomePage from "../pages/Income/Income";
import SummaryPage from "../pages/Summary/Summary";
import SyncIndicator from "../components/layout/SyncIndicator";
import { migrateLegacyData, hasLegacyData } from "../utils/migration";

export default function App() {
  const { user, loading, login, logout, isAuthenticated } = useAuth();
  const [migrated, setMigrated] = useState(false);

  useEffect(() => {
    if (user && !migrated && hasLegacyData()) {
      migrateLegacyData(user.uid)
        .then((result) => {
          console.log("Migracja zakończona:", result);
          setMigrated(true);
        })
        .catch((err) => {
          console.warn("Migracja nie powiodła się:", err);
          setMigrated(true);
        });
    }
  }, [user, migrated]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#FFF5E4] to-[#FFE3B3]">
        <div className="text-[#5B2C8E] font-head font-bold text-xl animate-pulse">
          Ładowanie Notatnika Mamy…
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage onLogin={login} />;
  }

  return (
    <BrowserRouter basename="/notatnik-mamy/">
      <div className="min-h-screen bg-gradient-to-br from-[#FFF5E4] to-[#FFE3B3] text-[#5B2C8E] font-body">
        <SyncIndicator />
        <Routes>
          <Route path="/" element={<Dashboard user={user} onLogout={logout} />} />
          <Route path="/notatnik" element={<NotesPage user={user} />} />
          <Route path="/paragony" element={<ReceiptsPage user={user} />} />
          <Route path="/dokumenty" element={<DocumentsPage user={user} />} />
          <Route path="/media" element={<MediaPage user={user} />} />
          <Route path="/przychody" element={<IncomePage user={user} />} />
          <Route path="/podsumowanie" element={<SummaryPage user={user} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

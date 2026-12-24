import { useState, useEffect, useCallback } from "react";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { DataProvider } from "@/data/DataContext";
import { StoreProvider, useStore } from "@/lib/store";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { StorageBanner } from "@/components/StorageBanner";
import { Toast } from "@/components/Toast";
import { SearchBar } from "@/components/SearchBar";
import Sidebar from "@/components/layout/Sidebar";
import MobileMenu from "@/components/layout/MobileMenu";
import Dashboard from "@/pages/Dashboard";
import Expenses from "@/pages/Expenses";
import Receipts from "@/pages/Receipts";
import Bills from "@/pages/Bills";
import Incomes from "@/pages/Incomes";
import Savings from "@/pages/Savings";
import Debts from "@/pages/Debts";
import UmowyKredyty from "@/pages/UmowyKredyty";
import DocumentImport from "@/pages/DocumentImport";
import Analysis from "@/pages/Analysis";
import BankStatement from "@/pages/BankStatement";
import Calendar from "@/pages/Calendar";
import Settings from "@/pages/Settings";
import Budget from "@/pages/Budget";
import BudgetHistory from "@/pages/BudgetHistory";
import Archive from "@/pages/Archive";
import BankZestawienia from "@/pages/BankZestawienia";
import BankTransferRodzinny from "@/pages/BankTransferRodzinny";
import BankAudyt from "@/pages/BankAudyt";
import BankReguly from "@/pages/BankReguly";
import BankAuditDiagnostic from "@/pages/BankAuditDiagnostic";
import { Button } from "@/components/ui/Button";
import { RefreshCw } from "lucide-react";
import { validateImportSchema } from "@/lib/db";

export default function App() {
  return (
    <StoreProvider>
      <AppContent />
    </StoreProvider>
  );
}

function AppContent() {
  const [syncOpen, setSyncOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { exportAll, importAll } = useStore();

  useEffect(() => {
    const handleSync = () => {
      setSyncOpen(true);
    };
    window.addEventListener("notatnik:sync-requested", handleSync);
    return () => window.removeEventListener("notatnik:sync-requested", handleSync);
  }, []);

  const handleSyncConfirm = useCallback(async () => {
    setSyncing(true);
    try {
      const data = await exportAll();
      const result = await importAll(data, true);
      if (result.valid) {
        setSyncOpen(false);
        window.location.reload();
      } else {
        window.alert(result.errors?.join("\n") || "Nie udało się zsynchronizować danych.");
      }
    } catch (error: any) {
      window.alert(error?.message || "Synchronizacja nie powiodła się. Dane nie zostały potwierdzone.");
    } finally {
      setSyncing(false);
    }
  }, [exportAll, importAll]);

  const handleSyncCancel = useCallback(() => {
    setSyncOpen(false);
  }, []);

  return (
    <HashRouter>
      <div className="min-h-screen bg-[#0a0a0a] text-[#eaeaea] flex flex-col">
        <StorageBanner />
        <Toast />

        <header className="sticky top-0 z-30 bg-[#0a0a0a]/95 backdrop-blur-md border-b border-[#2a2a2a]">
          <div className="flex items-center justify-between px-6 py-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2.5 rounded-lg text-[#eaeaea] hover:bg-[#1e1e1e] md:hidden"
                aria-label="Menu"
              >
                {mobileMenuOpen ? <span className="text-xl">✕</span> : <span className="text-xl">☰</span>}
              </button>
              <div className="w-8 h-8 rounded bg-[#e61e1e] flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold text-xs">N</span>
              </div>
              <div>
                <h1 className="font-black text-[#eaeaea] text-lg tracking-tight">NOTATNIK</h1>
                <p className="text-[10px] text-[#8a8a8a] font-bold uppercase">Domowy panel finansowy</p>
              </div>
            </div>
          </div>
        </header>

        <div className="flex flex-1 overflow-hidden min-h-0">
          <aside className="hidden md:flex flex-shrink-0 border-r border-[#2a2a2a] w-64 bg-[#0a0a0a]">
            <Sidebar isOpen={true} onClose={() => {}} disableBackdrop />
          </aside>
          <main className="flex-1 overflow-y-auto p-4 min-h-0">
            <MobileMenu isOpen={mobileMenuOpen} onClose={setMobileMenuOpen} />
            <SearchBar />
            <DataProvider>
              <Routes>
                <Route path="/" element={<ErrorBoundary><Dashboard /></ErrorBoundary>} />
                <Route path="/wydatki" element={<ErrorBoundary><Expenses /></ErrorBoundary>} />
                <Route path="/paragony" element={<ErrorBoundary><Receipts /></ErrorBoundary>} />
                <Route path="/import" element={<ErrorBoundary><DocumentImport /></ErrorBoundary>} />
                <Route path="/rachunki" element={<ErrorBoundary><Bills /></ErrorBoundary>} />
                <Route path="/przychody" element={<ErrorBoundary><Incomes /></ErrorBoundary>} />
                <Route path="/oszczednosci" element={<ErrorBoundary><Savings /></ErrorBoundary>} />
                <Route path="/dlugi" element={<ErrorBoundary><Debts /></ErrorBoundary>} />
                <Route path="/bank" element={<ErrorBoundary><BankStatement /></ErrorBoundary>} />
                <Route path="/analiza" element={<ErrorBoundary><Analysis /></ErrorBoundary>} />
                <Route path="/kalendarz" element={<ErrorBoundary><Calendar /></ErrorBoundary>} />
                <Route path="/gwarancje" element={<ErrorBoundary><Archive /></ErrorBoundary>} />
                <Route path="/umowy" element={<ErrorBoundary><UmowyKredyty /></ErrorBoundary>} />
                <Route path="/ustawienia" element={<ErrorBoundary><Settings /></ErrorBoundary>} />
                <Route path="/budzet" element={<ErrorBoundary><Budget /></ErrorBoundary>} />
                <Route path="/budzet-historia" element={<ErrorBoundary><BudgetHistory /></ErrorBoundary>} />
                <Route path="/archiwum" element={<ErrorBoundary><Archive /></ErrorBoundary>} />
                <Route path="/zestawienia" element={<ErrorBoundary><BankZestawienia /></ErrorBoundary>} />
                <Route path="/transfer-rodzinny" element={<ErrorBoundary><BankTransferRodzinny /></ErrorBoundary>} />
                <Route path="/bank-audyt" element={<ErrorBoundary><BankAudyt /></ErrorBoundary>} />
                <Route path="/bank-reguly" element={<ErrorBoundary><BankReguly /></ErrorBoundary>} />
<Route path="/bank-audit-diagnostic" element={<ErrorBoundary><BankAuditDiagnostic /></ErrorBoundary>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </DataProvider>
          </main>
        </div>

        {syncOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="fixed inset-0 bg-black/70" onClick={syncing ? undefined : handleSyncCancel} />
            <div role="dialog" aria-modal="true" className="relative z-10 bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-6 max-w-lg w-[calc(100%-2rem)] shadow-2xl">
              <h3 className="text-[#eaeaea] font-bold text-lg mb-2">Synchronizacja danych</h3>
              <p className="text-[#8a8a8a] text-sm mb-4">
                Eksportuj dane lokalne i zsynchronizuj z bazą online. Operacja nadpisze dane online.
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={handleSyncCancel} disabled={syncing}>Anuluj</Button>
                <Button variant="primary" onClick={handleSyncConfirm} disabled={syncing}>
                  {syncing ? <RefreshCw size={14} className="animate-spin" /> : <RefreshCw size={14} />} Synchronizuj
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </HashRouter>
  );
}
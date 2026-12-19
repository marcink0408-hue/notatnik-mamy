import { useState } from "react";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { DataProvider } from "@/data/DataContext";
import { StoreProvider } from "@/lib/store";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { StorageBanner } from "@/components/StorageBanner";
import { Toast } from "@/components/Toast";
import { SearchBar } from "@/components/SearchBar";
import Sidebar from "@/components/layout/Sidebar";
import Dashboard from "@/pages/Dashboard";
import Expenses from "@/pages/Expenses";
import Receipts from "@/pages/Receipts";
import Bills from "@/pages/Bills";
import Incomes from "@/pages/Incomes";
import Savings from "@/pages/Savings";
import Debts from "@/pages/Debts";
import DocumentImport from "@/pages/DocumentImport";
import Analysis from "@/pages/Analysis";
import Calendar from "@/pages/Calendar";
import Settings from "@/pages/Settings";
import Budget from "@/pages/Budget";
import BudgetHistory from "@/pages/BudgetHistory";
import Archive from "@/pages/Archive";

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <StoreProvider>
      <HashRouter>
        <div className="min-h-screen bg-[#0a0a0a] text-[#eaeaea] flex flex-col">
          <StorageBanner />
          <Toast />

          <header className="sticky top-0 z-30 bg-[#0a0a0a]/95 backdrop-blur-md border-b border-[#2a2a2a]">
            <div className="flex items-center justify-between px-6 py-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded bg-[#e61e1e] flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-xs">N</span>
                </div>
                <div>
                  <h1 className="font-black text-[#eaeaea] text-lg tracking-tight">NOTATNIK</h1>
                  <p className="text-[10px] text-[#8a8a8a] font-bold uppercase">Domowy panel finansowy</p>
                </div>
              </div>
              <SearchBar />
            </div>
          </header>

          <div className="flex flex-1 overflow-hidden">
            <div className="hidden md:flex border-r border-[#2a2a2a]">
              <Sidebar isOpen={true} onClose={() => setSidebarOpen(false)} disableBackdrop />
            </div>
            <div className="flex-1 overflow-y-auto p-4 md:pl-0">
              <div className="md:hidden p-4">
                <button
                  onClick={() => setSidebarOpen((o) => !o)}
                  className="p-2.5 rounded-lg text-[#eaeaea] hover:bg-[#1e1e1e]"
                  aria-label="Menu"
                >
                  {sidebarOpen ? "✕" : "☰"}
                </button>
              </div>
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
                  <Route path="/analiza" element={<ErrorBoundary><Analysis /></ErrorBoundary>} />
                  <Route path="/kalendarz" element={<ErrorBoundary><Calendar /></ErrorBoundary>} />
                  <Route path="/ustawienia" element={<ErrorBoundary><Settings /></ErrorBoundary>} />
                  <Route path="/budzet" element={<ErrorBoundary><Budget /></ErrorBoundary>} />
                  <Route path="/budzet-historia" element={<ErrorBoundary><BudgetHistory /></ErrorBoundary>} />
                  <Route path="/archiwum" element={<ErrorBoundary><Archive /></ErrorBoundary>} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </DataProvider>
            </div>
          </div>

          {sidebarOpen && (
            <>
              <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden" onClick={() => setSidebarOpen(false)} />
              <aside className="fixed inset-y-0 left-0 z-50 w-64 bg-[#0a0a0a] border-r border-[#2a2a2a] shadow-2xl transform transition-transform duration-300 md:hidden">
                <div className="p-6 border-b border-[#2a2a2a]">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-8 h-8 rounded bg-[#e61e1e] flex items-center justify-center">
                      <span className="text-white font-bold text-xs">N</span>
                    </div>
                    <span className="font-bold text-[#eaeaea] text-sm">NOTATNIK</span>
                  </div>
                  <button onClick={() => setSidebarOpen(false)} className="text-[#8a8a8a] hover:text-white text-2xl font-bold">
                    ✕
                  </button>
                </div>
                <Sidebar isOpen={true} onClose={() => setSidebarOpen(false)} disableBackdrop />
              </aside>
            </>
          )}
        </div>
      </HashRouter>
    </StoreProvider>
  );
}
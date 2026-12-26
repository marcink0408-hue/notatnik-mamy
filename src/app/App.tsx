import { useEffect, useMemo, useState } from "react";
import { HashRouter, Routes, Route, Navigate, NavLink } from "react-router-dom";
import { StoreProvider, useStore } from "@/lib/store";
import { subscribeSyncMetadata } from "@/lib/bankData";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Toast } from "@/components/Toast";
import { forecast, ymd, Balance } from "@/v2/logic";
import Start from "@/v2/Start";
import Payments from "@/v2/Payments";
import Meters from "@/v2/Meters";
import Add from "@/v2/Add";
import History from "@/v2/History";

const SKIP_KEY = "notatnik.skippedAccounts";
const TABS = [["/", "Start"], ["/platnosci", "Płatności"], ["/liczniki", "Liczniki"], ["/dodaj", "Dodaj"], ["/historia", "Historia"]];

export default function App() {
  return (<StoreProvider><Content /></StoreProvider>);
}

function Content() {
  const { data, bankTransactions, loading, bankLoading } = useStore();
  const [balances, setBalances] = useState<Balance[]>([]);
  const [skipped, setSkipped] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(SKIP_KEY) || "[]"); } catch { return []; }
  });
  useEffect(() => subscribeSyncMetadata((m: any) => setBalances(Object.values(m?.balances || {}) as Balance[])), []);
  const toggle = (account: string) => {
    const next = skipped.includes(account) ? skipped.filter((a) => a !== account) : [...skipped, account];
    setSkipped(next);
    try { localStorage.setItem(SKIP_KEY, JSON.stringify(next)); } catch { /* bez pamięci przeglądarki */ }
  };
  const f = useMemo(() => forecast({
    bank: bankTransactions, manual: data.transactions, templates: data.templates, obligations: data.obligations,
    balances, skippedAccounts: skipped, today: ymd(new Date()),
  }), [bankTransactions, data.transactions, data.templates, data.obligations, balances, skipped]);

  return (
    <HashRouter>
      <div className="min-h-screen bg-[#0a0a0a] text-[#eaeaea]">
        <Toast />
        <nav className="sticky top-0 z-30 flex overflow-x-auto bg-[#0a0a0a] border-b border-[#2a2a2a]">
          {TABS.map(([to, label]) => (
            <NavLink key={to} to={to} end className={({ isActive }) =>
              `px-4 py-3 font-bold whitespace-nowrap ${isActive ? "text-white border-b-2 border-[#e61e1e]" : "text-[#8a8a8a]"}`}>{label}</NavLink>
          ))}
        </nav>
        <main className="max-w-3xl mx-auto p-4 space-y-4">
          {loading || bankLoading ? <p className="text-[#8a8a8a]">Wczytywanie danych…</p> : (
            <ErrorBoundary>
              <Routes>
                <Route path="/" element={<Start f={f} balances={balances} skipped={skipped} toggle={toggle} />} />
                <Route path="/platnosci" element={<Payments f={f} />} />
                <Route path="/liczniki" element={<Meters />} />
                <Route path="/dodaj" element={<Add />} />
                <Route path="/historia" element={<History />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </ErrorBoundary>
          )}
        </main>
      </div>
    </HashRouter>
  );
}

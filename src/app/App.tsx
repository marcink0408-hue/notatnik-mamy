import { useState } from "react";
import { HashRouter, Routes, Route } from "react-router-dom";
import { DataProvider } from "@/data/DataContext";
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
import Sidebar from "@/components/layout/Sidebar";
import MobileMenu from "@/components/layout/MobileMenu";
import TopBar from "@/components/layout/TopBar";

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <DataProvider>
      <HashRouter>
        <div className="min-h-screen bg-[#0a0a0a] text-[#eaeaea]">
          <TopBar />
          <div className="flex md:hidden">
            <MobileMenu />
          </div>
          <div className="hidden md:flex">
            <Sidebar isOpen={true} onClose={() => {}} disableBackdrop />
          </div>
          <div className="md:pl-64 p-4">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/wydatki" element={<Expenses />} />
              <Route path="/paragony" element={<Receipts />} />
              <Route path="/import" element={<DocumentImport />} />
              <Route path="/rachunki" element={<Bills />} />
              <Route path="/przychody" element={<Incomes />} />
              <Route path="/oszczednosci" element={<Savings />} />
              <Route path="/dlugi" element={<Debts />} />
              <Route path="/analiza" element={<Analysis />} />
              <Route path="/kalendarz" element={<Calendar />} />
              <Route path="/ustawienia" element={<Settings />} />
              <Route path="*" element={<NavigateToHome />} />
            </Routes>
          </div>
        </div>
      </HashRouter>
    </DataProvider>
  );
}

function NavigateToHome() {
  return null;
}
import { useData } from "@/data/DataContext";
import { formatPLN, formatDatePL } from "@/utils/format";
import { StatCard } from "@/components/ui/StatCard";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LayoutDashboard, CreditCard, TrendingUp, PiggyBank, MinusCircle, FileText, Receipt } from "lucide-react";

export default function Dashboard() {
  const { expenses, incomes, receipts, media: bills, goals, debts } = useData();

  const totalExpenses = expenses.reduce((a, e) => a + e.amount, 0);
  const totalIncomes = incomes.reduce((a, i) => a + i.amount, 0);
  const balance = totalIncomes - totalExpenses;
  const totalSavings = goals.reduce((a, g) => a + g.savedAmount, 0);
  const totalDebts = debts.reduce((a, d) => a + d.remainingAmount, 0);
  const recentExpenses = [...expenses].slice(0, 5);
  const upcomingBills = [...bills].slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Pulpit</h2>
          <p className="text-[#8a8a8a] text-sm">Najważniejsze informacje finansowe na jeden rzut oka</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#2a2a2a] bg-[#141414] text-xs font-bold">
          <span className="w-2 h-2 rounded-full bg-[#22c55e]"></span>
          <span>Połączono z bazą danych</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard value={formatPLN(totalExpenses)} label="Wydatki" icon={<CreditCard size={20} strokeWidth={2} />} className="text-[#ef4444]" />
        <StatCard value={formatPLN(totalIncomes)} label="Przychody" icon={<TrendingUp size={20} strokeWidth={2} />} className="text-[#22c55e]" />
        <StatCard value={formatPLN(balance)} label="Bilans" icon={<LayoutDashboard size={20} strokeWidth={2} />} className={balance >= 0 ? "text-[#22c55e]" : "text-[#ef4444]"} />
        <StatCard value={formatPLN(totalSavings)} label="Oszczędności" icon={<PiggyBank size={20} strokeWidth={2} />} className="text-[#f59e0b]" />
        <StatCard value={formatPLN(totalDebts)} label="Zadłużenie" icon={<MinusCircle size={20} strokeWidth={2} />} className="text-[#ef4444]" />
        <StatCard value={expenses.length + incomes.length + bills.length} label="Transakcje" icon={<FileText size={20} strokeWidth={2} />} className="text-[#e61e1e]" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card header="Najnowsze wydatki">
            <div className="p-4">
              {recentExpenses.length ? (
                <div className="space-y-3">
                  {recentExpenses.map((e) => (
                    <div key={e.id} className="flex items-center justify-between p-3 rounded-xl border border-[#2a2a2a] bg-[#141414]/50">
                      <div className="flex-1">
                        <div className="font-bold text-[#eaeaea] text-sm">{e.name}</div>
                        <div className="text-xs text-[#8a8a8a]">{formatDatePL(e.date)} {e.store ? " · " + e.store : ""}</div>
                        <Badge variant="expense">{e.category}</Badge>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-[#ef4444]">-{formatPLN(e.amount)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon={<CreditCard size={32} strokeWidth={2} />} title="Brak wydatków" description="Dodaj pierwszy wydatek w zakładce Wydatki." />
              )}
            </div>
          </Card>
        </div>

        <div>
          <Card header="Najbliższe rachunki">
            <div className="p-4">
              {upcomingBills.length ? (
                <div className="space-y-3">
                  {upcomingBills.map((b) => (
                    <div key={b.id} className="flex items-center justify-between p-3 rounded-xl border border-[#2a2a2a] bg-[#141414]/50">
                      <div className="flex-1">
                        <div className="font-bold text-[#eaeaea] text-sm">{b.type}</div>
                        <div className="text-xs text-[#8a8a8a]">{formatDatePL(b.date)}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-[#e61e1e]">{formatPLN(b.amount)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon={<Receipt size={32} strokeWidth={2} />} title="Brak rachunków" description="Dodaj pierwszy rachunek w zakładce Rachunki." />
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
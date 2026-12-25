// Notatnik Mamy – Historia budżetu (pages/BudgetHistory.tsx).
import { useMemo } from "react";
import { useStore } from "@/lib/store";
import { getExpenses, getIncomes } from "@/lib/bankAggregates";
import { formatPLN } from "@/utils/format";
import { Card } from "@/components/ui/Card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { EmptyState } from "@/components/ui/EmptyState";
import { Badge } from "@/components/ui/Badge";
import { AlertTriangle, CheckCircle2 } from "lucide-react";

export default function BudgetHistory() {
  const { data } = useStore();
  const snapshots = data.budgetSnapshots.slice().reverse();
  const transactions = data.transactions || [];
  const bankTransactions = data.bankTransactions || [];
  const documents = data.documents || [];

  const byMonth = useMemo(() => {
    const map = new Map();
    snapshots.forEach(s => { map.set(s.miesiąc, s); });

    // Oblicz rzeczywiste przychody i wydatki z transakcji per miesiąc (ręczne + bank)
    const allTx = [...getIncomes(transactions, bankTransactions, documents), ...getExpenses(transactions, bankTransactions, documents)];
    const actualByMonth: Record<string, { przychody: number; wydatki: number }> = {};
    allTx
      .filter(t => t.status === "potwierdzony")
      .forEach(t => {
        const mk = t.data.slice(0, 7);
        if (!actualByMonth[mk]) actualByMonth[mk] = { przychody: 0, wydatki: 0 };
        if (t.kierunek === "przychód") actualByMonth[mk].przychody += t.kwota;
        else actualByMonth[mk].wydatki += t.kwota;
      });

    return Array.from(map.entries()).map(([m, s]) => {
      const actual = actualByMonth[m] || { przychody: 0, wydatki: 0 };
      const prognozaPrzychody = s.prognozowanePrzychody;
      const roznicaPln = prognozaPrzychody - actual.przychody;
      const trafność = prognozaPrzychody > 0 ? Math.round((1 - Math.abs(roznicaPln) / prognozaPrzychody) * 100) : 100;
      return {
        miesiąc: m,
        ...s,
        actualPrzychody: actual.przychody,
        actualWydatki: actual.wydatki,
        roznicaPln,
        trafność,
      };
    });
  }, [snapshots, transactions, bankTransactions, documents]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Historia budżetu</h2>
          <p className="text-[#8a8a8a] text-sm">Porównanie prognoz z rzeczywistości dla każdego miesiąca</p>
        </div>
      </div>

      {byMonth.length === 0 ? (
        <EmptyState icon={<Badge variant="default">-</Badge>} title="Brak migawek budżetu" description="Przelicz budżet w zakładce Budżet, aby zapisać migawkę." />
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card header="Prognoza vs rzeczywistość (przychody)">
              <div className="p-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byMonth}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="miesiąc" tick={{ fontSize: 10 }} />
                    <YAxis tickFormatter={(v) => formatPLN(v).replace("PLN", "")} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar name="Prognozowane przychody" dataKey="prognozowanePrzychody" fill="#22c55e" radius={[4, 4, 0, 0]} />
                    <Bar name="Rzeczywiste przychody" dataKey="actualPrzychody" fill="#e61e1e" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card header="Tabela migawek budżetu">
              <div className="p-4 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#1e1e1e]">
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Miesiąc</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Przychody prognoza</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Przychody rzeczywiste</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Różnica PLN</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Trafność</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Pominięte</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byMonth.map((s) => {
                      const roznicaKolor = s.roznicaPln >= 0 ? "#22c55e" : "#ef4444";
                      const trafnośćKolor = s.trafność >= 80 ? "#22c55e" : s.trafność >= 50 ? "#f59e0b" : "#ef4444";
                      const trafnośćIcon = s.trafność >= 80 ? <CheckCircle2 size={10} className="mr-1" /> : <AlertTriangle size={10} className="mr-1" />;
                      return (
                        <tr key={s.miesic} className="border-b border-[#2a2a2a]/50">
                          <td className="px-4 py-3 text-xs text-[#eaeaea] font-bold">{s.miesiąc}</td>
                          <td className="px-4 py-3 text-xs text-[#eaeaea]">{formatPLN(s.prognozowanePrzychody)}</td>
                          <td className="px-4 py-3 text-xs text-[#eaeaea]">{formatPLN(s.actualPrzychody)}</td>
                          <td className={`px-4 py-3 text-xs font-bold ${roznicaKolor}`}>{s.roznicaPln >= 0 ? "+" : ""}{formatPLN(s.roznicaPln)}</td>
                          <td className={`px-4 py-3 text-xs font-bold ${trafnośćKolor}`}>
                            {trafnośćIcon}{s.trafność}%
                          </td>
                          <td className="px-4 py-3 text-xs text-[#8a8a8a]">{s.liczbaPominitych}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
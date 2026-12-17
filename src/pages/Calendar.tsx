import { useMemo } from "react";
import { useData } from "@/data/DataContext";
import { formatPLN } from "@/utils/format";
import { Card } from "@/components/ui/Card";
import { ChartCard } from "@/components/ui/ChartCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Badge } from "@/components/ui/Badge";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";

export default function Calendar() {
  const { expenses, incomes } = useData();
  const safeExpenses = Array.isArray(expenses) ? expenses : [];
  const safeIncomes = Array.isArray(incomes) ? incomes : [];

  const byMonth = useMemo(() => {
    const inc: Record<string, number> = {}; const exp: Record<string, number> = {};
    safeIncomes.forEach(i => { const k = i.date.slice(0, 7); inc[k] = (inc[k] || 0) + i.amount; });
    safeExpenses.forEach(e => { const k = e.date.slice(0, 7); exp[k] = (exp[k] || 0) + e.amount; });
    const months = [...new Set([...Object.keys(inc), ...Object.keys(exp)])].sort();
    return Array.from(months).map(m => ({ month: m, income: inc[m] || 0, expenses: exp[m] || 0 }));
  }, [safeExpenses, safeIncomes]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Kalendarz</h2>
          <p className="text-[#8a8a8a] text-sm">Przychody, wydatki i trendy w czasie</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 text-center">
          <div className="text-xs font-bold text-[#22c55e] uppercase">Przychody (wszechczas)</div>
          <div className="text-3xl font-bold text-[#eaeaea]">{formatPLN(byMonth.reduce((a, b) => a + b.income, 0))}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 text-center">
          <div className="text-xs font-bold text-[#ef4444] uppercase">Wydatki (wszechczas)</div>
          <div className="text-3xl font-bold text-[#eaeaea]">{formatPLN(byMonth.reduce((a, b) => a + b.expenses, 0))}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 text-center">
          <div className="text-xs font-bold text-[#e61e1e] uppercase">Bilans (wszechczas)</div>
          <div className="text-3xl font-bold text-[#eaeaea]">{formatPLN(byMonth.reduce((a, b) => a + b.income - b.expenses, 0))}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 text-center">
          <div className="text-xs font-bold text-[#f59e0b] uppercase">Średnia miesięczna</div>
          <div className="text-3xl font-bold text-[#eaeaea]">{formatPLN(byMonth.length ? byMonth.reduce((a, b) => a + b.income - b.expenses, 0) / byMonth.length : 0)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <Card header="Przychody vs wydatki">
            <div className="p-4">
              {byMonth.length ? (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byMonth}>
                      <CartesianGrid vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                      <YAxis tickFormatter={(v) => formatPLN(v).replace("PLN", "")} tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar name="Przychody" dataKey="income" fill="#22c55e" radius={[4, 4, 0, 0]} />
                      <Bar name="Wydatki" dataKey="expenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState icon={<Badge variant="default">-</Badge>} title="Brak danych" />
              )}
            </div>
          </Card>
        </div>
        <div>
          <Card header="Trend wydatków">
            <div className="p-4">
              {byMonth.length ? (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={byMonth}>
                      <CartesianGrid vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                      <YAxis tickFormatter={(v) => formatPLN(v).replace("PLN", "")} tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Line type="monotone" dataKey="expenses" stroke="#ef4444" strokeWidth={3} dot />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState icon={<Badge variant="default">-</Badge>} title="Brak danych" />
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

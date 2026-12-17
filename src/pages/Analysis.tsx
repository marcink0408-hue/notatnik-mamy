import { useMemo } from "react";
import { useData } from "@/data/DataContext";
import { formatPLN } from "@/utils/format";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PieChart, Pie, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";

export default function Analysis() {
  const { expenses, incomes } = useData();
  const safeExpenses = Array.isArray(expenses) ? expenses : [];
  const safeIncomes = Array.isArray(incomes) ? incomes : [];
  const m = new Date().toISOString().slice(0, 7);
  const me = safeExpenses.filter(e => e.date.startsWith(m));
  const mi = safeIncomes.filter(i => i.date.startsWith(m));
  const te = me.reduce((a, e) => a + e.amount, 0);
  const ti = mi.reduce((a, i) => a + i.amount, 0);

  const byCategory = useMemo(() => {
    const g: Record<string, number> = {};
    me.forEach(e => { g[e.category] = (g[e.category] || 0) + e.amount; });
    return Object.entries(g).sort((a, b) => b[1] - a[1]);
  }, [me]);

  const byMonth = useMemo(() => {
    const inc: Record<string, number> = {}; const exp: Record<string, number> = {};
    safeIncomes.forEach(i => { const k = i.date.slice(0, 7); inc[k] = (inc[k] || 0) + i.amount; });
    safeExpenses.forEach(e => { const k = e.date.slice(0, 7); exp[k] = (exp[k] || 0) + e.amount; });
    const months = [...new Set([...Object.keys(inc), ...Object.keys(exp)])].sort();
    return Array.from(months).map(m => ({ month: m, income: inc[m] || 0, expenses: exp[m] || 0 }));
  }, [safeExpenses, safeIncomes]);

  const balanceColor = ti >= te ? "text-[#22c55e]" : "text-[#ef4444]";

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Analiza</h2>
          <p className="text-[#8a8a8a] text-sm">Wydatki, przychody, kategorie i trendy</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 text-center">
          <div className="text-xs font-bold text-[#ef4444] uppercase">Wydatki ten miesiąc</div>
          <div className="text-3xl font-bold text-[#eaeaea]">{formatPLN(te)}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 text-center">
          <div className="text-xs font-bold text-[#22c55e] uppercase">Przychody ten miesiąc</div>
          <div className="text-3xl font-bold text-[#eaeaea]">{formatPLN(ti)}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 text-center">
          <div className="text-xs font-bold text-[#e61e1e] uppercase">Bilans</div>
          <div className={"text-3xl font-bold " + balanceColor}>{formatPLN(ti - te)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <Card header="Wydatki według kategorii">
            <div className="p-4">
              {byCategory.length ? (
                <>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Tooltip />
                        <Pie data={byCategory.map(([n, v]) => ({ name: n, value: v }))} dataKey="value" nameKey="name" innerRadius={60} outerRadius={80} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-4 space-y-2">
                    {byCategory.map(([n, v]) => (
                      <div key={n} className="flex justify-between">
                        <Badge variant="expense">{n}</Badge>
                        <div className="text-right"><div className="font-bold text-[#eaeaea]">{formatPLN(v)}</div><div className="text-[11px] text-[#8a8a8a] font-bold">{te > 0 ? ((v / te) * 100).toFixed(0) : "0"}%</div></div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <EmptyState icon={<Badge variant="expense">-</Badge>} title="Brak wydatków" />
              )}
            </div>
          </Card>
        </div>
        <div>
          <Card header="Przychody vs wydatki (miesiące)">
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
      </div>
    </div>
  );
}

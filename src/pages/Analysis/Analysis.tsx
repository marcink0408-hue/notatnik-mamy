import { useMemo } from "react";
import { useData } from "../../data/DataContext";
import { formatPLN, formatDatePL } from "../../utils/format";
import { PieChart, Pie, Tooltip, ResponsiveContainer } from "recharts";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";

export default function AnalysisPage() {
  const { expenses, incomes } = useData();
  const m = new Date().toISOString().slice(0, 7);
  const me = expenses.filter(e => e.date.startsWith(m));
  const mi = incomes.filter(i => i.date.startsWith(m));
  const te = me.reduce((a, e) => a + e.amount, 0);
  const ti = mi.reduce((a, i) => a + i.amount, 0);
  const bc = useMemo(() => {
    const g: Record<string, number> = {};
    me.forEach(e => { g[e.category] = (g[e.category] || 0) + e.amount; });
    return Object.entries(g).sort((a, b) => b[1] - a[1]);
  }, [me]);
  const pct = (v: number) => te > 0 ? ((v / te) * 100).toFixed(0) : "0";
  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-head font-black text-2xl text-[#673AB7]">Na co wydajesz – Analiza</h2>
          <p className="text-[#666] text-sm">Wydatki, kategorie i sklepy w tym miesiącu</p>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#FEE2E2] rounded-2xl border border-[#FCA5A5] p-6">
          <div className="text-xs font-bold text-[#991B1B] uppercase">Wydatki ten miesiąc</div>
          <div className="text-3xl font-black text-[#991B1B]">{formatPLN(te)}</div>
        </div>
        <div className="bg-[#D1FAE5] rounded-2xl border border-[#86EFAC] p-6">
          <div className="text-xs font-bold text-[#065F46] uppercase">Przychody ten miesiąc</div>
          <div className="text-3xl font-black text-[#065F46]">{formatPLN(ti)}</div>
        </div>
        <div className="bg-[#E0E7FF] rounded-2xl border border-[#93C5FD] p-6">
          <div className="text-xs font-bold text-[#1E3A8A] uppercase">Bilans</div>
          <div className={`text-3xl font-black ${ti >= te ? "text-[#065F46]" : "text-[#991B1B]"}`}>{formatPLN(ti - te)}</div>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card header="Wydatki według kategorii">
            <div className="p-4">
              {bc.length ? (
                <>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%"><PieChart><Tooltip /><Pie data={bc.map(([n, v]) => ({ name: n, value: v }))} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} /></PieChart></ResponsiveContainer>
                  </div>
                  <div className="mt-4 space-y-2">
                  {bc.map(([n, v]) => (
                    <div key={n} className="flex items-center justify-between">
                      <Badge variant="default">{n}</Badge>
                      <div className="text-right"><div className="font-black text-[#673AB7]">{formatPLN(v)}</div><div className="text-[11px] text-[#666] font-bold">{pct(v)}%</div></div>
                    </div>
                  ))}
                </div>
                </>
              ) : (
                <div className="text-center py-8 text-[#666] text-sm">Brak wydatków</div>
              )}
            </div>
          </Card>
        </div>
        <div className="lg:col-span-1">
          <Card header="Najczęstsze sklepy">
            <div className="p-4">
              <div className="space-y-3">
                {bc.slice(0, 10).map(([n, v]) => (
                  <div key={n} className="flex justify-between p-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc]">
                    <span className="text-[#673AB7] font-bold text-sm">{n}</span>
                    <div className="text-right"><div className="font-bold text-[#673AB7]">{formatPLN(v)}</div><div className="text-[11px] text-[#666] font-bold">{pct(v)}%</div></div>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
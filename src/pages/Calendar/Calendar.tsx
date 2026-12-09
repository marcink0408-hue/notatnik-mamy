import { useMemo } from "react";
import { useData } from "../../data/DataContext";
import { formatPLN, formatDatePL } from "../../utils/format";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";

export default function CalendarPage() {
  const { expenses, incomes } = useData();
  const byMonth = useMemo(() => {
    const inc: Record<string, number> = {}; const exp: Record<string, number> = {};
    incomes.forEach(i => { const k = i.date.slice(0, 7); inc[k] = (inc[k] || 0) + i.amount; });
    expenses.forEach(e => { const k = e.date.slice(0, 7); exp[k] = (exp[k] || 0) + e.amount; });
    const months = new Set([...Object.keys(inc), ...Object.keys(exp)]).sort();
    return Array.from(months).map(m => ({ month: m, income: inc[m] || 0, expenses: exp[m] || 0 }));
  }, [expenses, incomes]);
  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-head font-black text-2xl text-[#673AB7]">Miesiąc i rok</h2>
          <p className="text-[#666] text-sm">Przychody, wydatki i trendy w czasie</p>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="bg-[#E0E7FF] rounded-2xl border border-[#93C5FD] p-6">
          <div className="text-xs font-bold text-[#1E3A8A] uppercase">Przychody</div>
          <div className="text-3xl font-black text-[#065F46]">{formatPLN(byMonth.reduce((a, b) => a + b.income, 0))}</div>
        </div>
        <div className="bg-[#FEE2E2] rounded-2xl border border-[#FCA5A5] p-6">
          <div className="text-xs font-bold text-[#991B1B] uppercase">Wydatki</div>
          <div className="text-3xl font-black text-[#991B1B]">{formatPLN(byMonth.reduce((a, b) => a + b.expenses, 0))}</div>
        </div>
        <div className="bg-[#D1FAE5] rounded-2xl border border-[#86EFAC] p-6">
          <div className="text-xs font-bold text-[#065F46] uppercase">Bilans</div>
          <div className={`text-3xl font-black`}>{formatPLN(byMonth.reduce((a, b) => a + b.income - b.expenses, 0))}</div>
        </div>
        <div className="bg-[#FDE68A] rounded-2xl border border-[#FCD34D] p-6">
          <div className="text-xs font-bold text-[#92400E] uppercase">Średnia miesięczna</div>
          <div className="text-3xl font-black text-[#92400E]">{formatPLN(byMonth.length ? byMonth.reduce((a, b) => a + b.income - b.expenses, 0) / byMonth.length : 0)}</div>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="lg:col-span-1">
          <Card header="Przychody vs wydatki">
            <div className="p-4">
              {byMonth.length ? (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%"><BarChart data={byMonth}><CartesianGrid vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 10 }} /><YAxis tickFormatter={(v) => formatPLN(v).replace("PLN", "")} tick={{ fontSize: 10 }} /><Tooltip /><Bar name="Przychody" dataKey="income" fill="#10B981" radius={[4, 4, 0, 0]} /><Bar name="Wydatki" dataKey="expenses" fill="#EF4444" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer>
                </div>
              ) : <div className="text-center py-8 text-[#666] text-sm">Brak danych</div>}
            </div>
          </Card>
        </div>
        <div className="lg:col-span-1">
          <Card header="Trend wydatków">
            <div className="p-4">
              {byMonth.length ? (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%"><LineChart data={byMonth}><CartesianGrid vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 10 }} /><YAxis tickFormatter={(v) => formatPLN(v).replace("PLN", "")} tick={{ fontSize: 10 }} /><Tooltip /><Line type="monotone" dataKey="expenses" stroke="#EF4444" strokeWidth={3} dot /></LineChart></ResponsiveContainer>
                </div>
              ) : <div className="text-center py-8 text-[#666] text-sm">Brak danych</div>}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
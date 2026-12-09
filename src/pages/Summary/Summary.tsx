import { useMemo } from "react";
import { useRealtime } from "../../hooks/useRealtime";
import { useSyncStatus } from "../../hooks/useSyncStatus";
import { dbService, type AppIncome, type AppReceipt } from "../../services/database";
import { formatPLN, formatDatePL, groupByMonth, sumBy } from "../../utils/format";
import { PieChart, Pie, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";

export default function SummaryPage({ user }: { user: any }) {
  const { setStatus, online } = useSyncStatus();
  const receipts = useRealtime<AppReceipt>("receipts");
  const income = useRealtime<AppIncome>("income");

  const totalIncome = useMemo(() => sumBy(income.data, "amount"), [income.data]);
  const totalExpenses = useMemo(() => sumBy(receipts.data, "total"), [receipts.data]);
  const balance = totalIncome - totalExpenses;

  const expensesByCategory = useMemo(() => {
    const grouped: Record<string, number> = {};
    receipts.data.forEach((r) => { grouped[r.category] = (grouped[r.category] || 0) + r.total; });
    return Object.entries(grouped).map(([name, value]) => ({ name, value }));
  }, [receipts.data]);

  const byMonth = useMemo(() => {
    const inc = groupByMonth(income.data, "date");
    const exp = groupByMonth(receipts.data, "date");
    const months = new Set([...Object.keys(inc), ...Object.keys(exp)]);
    return Array.from(months).sort().map((m) => ({
      month: m,
      income: sumBy(inc[m] || [], "amount"),
      expenses: sumBy(exp[m] || [], "total"),
    }));
  }, [income.data, receipts.data]);

  const recent = useMemo(() => {
    const all = [
      ...income.data.map((i) => ({ date: i.date, label: i.source, amount: i.amount, type: "income" as const })),
      ...receipts.data.map((r) => ({ date: r.date, label: r.store, amount: r.total, type: "expense" as const })),
    ];
    return all.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
  }, [income.data, receipts.data]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-head font-black text-2xl text-[#5B2C8E]">Podsumowanie finansowe</h2>
          <p className="text-[#8E6BC2] text-sm">Analiza wydatków, przychodów i bilansu na podstawie rzeczywistych danych</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#FFD599] shadow-[0_4px_0_#FFD599] text-xs font-head">
          <span className={`w-2 h-2 rounded-full ${online ? "bg-[#22C55E]" : "bg-[#EF4444]"}`}></span>
          <span>{online ? "Połączono z Firebase" : "Brak połączenia"}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#FFF8E1] rounded-xl border border-[#FFD599] p-5 shadow-[0_4px_0_#FFD599]">
          <div className="text-xs font-head font-bold text-[#8E6BC2] uppercase">Przychody</div>
          <div className="text-[#065F46] font-head font-bold text-2xl">{formatPLN(totalIncome)}</div>
        </div>
        <div className="bg-[#FFF8E1] rounded-xl border border-[#FFD599] p-5 shadow-[0_4px_0_#FFD599]">
          <div className="text-xs font-head font-bold text-[#8E6BC2] uppercase">Wydatki</div>
          <div className="text-[#991B1B] font-head font-bold text-2xl">{formatPLN(totalExpenses)}</div>
        </div>
        <div className="bg-[#FFF8E1] rounded-xl border border-[#FFD599] p-5 shadow-[0_4px_0_#FFD599]">
          <div className="text-xs font-head font-bold text-[#8E6BC2] uppercase">Bilans</div>
          <div className={`font-head font-bold text-2xl ${balance >= 0 ? "text-[#065F46]" : "text-[#991B1B]"}`}>{formatPLN(balance)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border-2 border-[#FFD599] shadow-[0_6px_0_#FFD599] overflow-hidden">
          <div className="bg-gradient-to-r from-[#FFD93D] to-[#FFE3B3] px-4 py-3 border-b border-[#FFD599]">
            <h3 className="font-head font-black text-[#4A2270] text-sm flex items-center gap-2">Wydatki według kategorii</h3>
          </div>
          <div className="p-4">
            {expensesByCategory.length ? (
              <>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={expensesByCategory}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        fill="#8884d8"
                        label
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-4 space-y-2">
                  {expensesByCategory.map((e) => (
                    <div key={e.name} className="flex justify-between text-sm">
                      <span className="text-[#8E6BC2] font-head">{e.name}</span>
                      <span className="text-[#5B2C8E] font-head font-bold">{formatPLN(e.value)}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-center py-8 text-[#8E6BC2] text-sm">Brak wydatków</div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border-2 border-[#FFD599] shadow-[0_6px_0_#FFD599] overflow-hidden">
          <div className="bg-gradient-to-r from-[#FFD93D] to-[#FFE3B3] px-4 py-3 border-b border-[#FFD599]">
            <h3 className="font-head font-black text-[#4A2270] text-sm flex items-center gap-2">Przychody i wydatki miesięczne</h3>
          </div>
          <div className="p-4">
            {byMonth.length ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byMonth}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                    <YAxis tickFormatter={(v) => formatPLN(v).replace("PLN", "")} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar name="Przychody" dataKey="income" fill="#065F46" radius={[4, 4, 0, 0]} />
                    <Bar name="Wydatki" dataKey="expenses" fill="#991B1B" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="text-center py-8 text-[#8E6BC2] text-sm">Brak danych miesięcznych</div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border-2 border-[#FFD599] shadow-[0_6px_0_#FFD599] overflow-hidden">
        <div className="bg-gradient-to-r from-[#FFD93D] to-[#FFE3B3] px-4 py-3 border-b border-[#FFD599]">
          <h3 className="font-head font-black text-[#4A2270] text-sm flex items-center gap-2">Historia finansowa</h3>
        </div>
        <div className="p-4">
          {recent.length ? (
            <div className="space-y-2">
              {recent.map((item) => (
                <div key={item.date + item.label} className="flex items-center justify-between p-2 rounded-lg border border-[#FFD599]/50 bg-[#FFF8E1]/50">
                  <div>
                    <div className="text-sm font-head text-[#5B2C8E]">{item.label}</div>
                    <div className="text-[10px] text-[#8E6BC2] font-head">{formatDatePL(item.date)}</div>
                  </div>
                  <div className={`font-head font-bold ${item.type === "income" ? "text-[#065F46]" : "text-[#991B1B]"}`}>
                    {item.type === "income" ? "+" : "-"} {formatPLN(item.amount)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-[#8E6BC2] text-sm">Brak historii finansowej</div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border-2 border-[#FFD599] shadow-[0_6px_0_#FFD599] overflow-hidden p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-head font-black text-[#4A2270] text-sm">Prognoza budżetu</h3>
            <p className="text-xs text-[#8E6BC2]">Szacunek na podstawie ostatnich miesięcy</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => {}}>Odśwież</Button>
        </div>
        <div className="mt-4">
          {balance >= 0 ? (
            <div className="text-[#065F46] font-head">Bilans dodatni – możesz bezpiecznie planować wydatki.</div>
          ) : (
            <div className="text-[#991B1B] font-head">Bilans ujemny – warto przeanalizować wydatki.</div>
          )}
        </div>
      </div>
    </div>
  );
}

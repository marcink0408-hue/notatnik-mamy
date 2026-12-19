// Notatnik Mamy – Historia budetu (pages/BudgetHistory.tsx).
import { useMemo } from "react";
import { useStore } from "@/lib/store";
import { formatPLN } from "@/utils/format";
import { Card } from "@/components/ui/Card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { EmptyState } from "@/components/ui/EmptyState";
import { Badge } from "@/components/ui/Badge";

export default function BudgetHistory() {
  const { data } = useStore();
  const snapshots = data.budgetSnapshots.slice().reverse();

  const byMonth = useMemo(() => {
    const map = new Map();
    snapshots.forEach(s => { map.set(s.miesic, s); });
    return Array.from(map.entries()).map(([m, s]) => ({ miesic: m, ...s }));
  }, [snapshots]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Historia budetu</h2>
          <p className="text-[#8a8a8a] text-sm">Porównanie prognoz z rzeczywistoci dla kadego miesica</p>
        </div>
      </div>

      {byMonth.length === 0 ? (
        <EmptyState icon={<Badge variant="default">-</Badge>} title="Brak migawek budetu" description="Przelej budet w zakadce Budet, aby zapisa migawk." />
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card header="Prognoza vs rzeczywisto">
              <div className="p-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byMonth}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="miesic" tick={{ fontSize: 10 }} />
                    <YAxis tickFormatter={(v) => formatPLN(v).replace("PLN", "")} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar name="Pozostay budet (prognoza)" dataKey="pozostayBudet" fill="#22c55e" radius={[4, 4, 0, 0]} />
                    <Bar name="Wydatki cykliczne" dataKey="wydatkiCykliczne" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card header="Tabela migawek">
              <div className="p-4 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#1e1e1e]">
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Miesic</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Przychody</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Wydatki cykliczne</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Raty</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Rachunki</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Pozostao</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Pominite</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byMonth.map((s) => (
                      <tr key={s.miesic} className="border-b border-[#2a2a2a]/50">
                        <td className="px-4 py-3 text-xs text-[#eaeaea] font-bold">{s.miesic}</td>
                        <td className="px-4 py-3 text-xs text-[#eaeaea]">{formatPLN(s.prognozowanePrzychody)}</td>
                        <td className="px-4 py-3 text-xs text-[#eaeaea]">{formatPLN(s.wydatkiCykliczne)}</td>
                        <td className="px-4 py-3 text-xs text-[#eaeaea]">{formatPLN(s.raty)}</td>
                        <td className="px-4 py-3 text-xs text-[#eaeaea]">{formatPLN(s.rachunki)}</td>
                        <td className="px-4 py-3 text-xs font-bold text-[#22c55e]">{formatPLN(s.pozostayBudet)}</td>
                        <td className="px-4 py-3 text-xs text-[#8a8a8a]">{s.liczbaPominitych}</td>
                      </tr>
                    ))}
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
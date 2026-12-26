// Notatnik Mamy – Analiza (pages/Analysis.tsx).
// Odczytuje dane wyłącznie ze wspólnego magazynu (useStore / @/lib/store).

import { useMemo, useState } from "react";
import PodzialWyciagu from "@/components/PodzialWyciagu";
import { todayYMD } from "@/utils/date";
import { useStore } from "@/lib/store";
import { formatPLN } from "@/utils/format";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { PieChart, Pie, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, LineChart, Line } from "recharts";
import { ShoppingCart, Store, CreditCard, Monitor, TrendingUp, AlertTriangle, Wallet, Activity, PieChart as PieIcon } from "lucide-react";
import { computeBankKPI, getExpenses, getIncomes } from "@/lib/bankAggregates";

export default function Analysis() {
  const { data, bankTransactions } = useStore();
  const manualTransactions = data.transactions || [];
  const receiptItems = data.receiptItems || [];
  const documents = data.documents || [];
  const allTransactions = [...getIncomes(manualTransactions, bankTransactions, documents), ...getExpenses(manualTransactions, bankTransactions, documents)];
  const safeTransactions = Array.isArray(allTransactions) ? allTransactions : [];
  const [m, setMonth] = useState(todayYMD().slice(0, 7));
  const me = safeTransactions.filter((e) => e.kierunek === "wydatek" && e.data.startsWith(m));
  const mi = safeTransactions.filter((i) => i.kierunek === "przychód" && i.data.startsWith(m));
  const te = me.reduce((a, e) => a + e.kwota, 0);
  const ti = mi.reduce((a, i) => a + i.kwota, 0);

  const byCategory = useMemo(() => {
    const g: Record<string, number> = {};
    me.forEach((e) => {
      g[e.kategoria] = (g[e.kategoria] || 0) + e.kwota;
    });
    return Object.entries(g).sort((a, b) => b[1] - a[1]);
  }, [me]);

  const byShop = useMemo(() => {
    const g: Record<string, number> = {};
    me.forEach((e) => {
      g[e.sprzedawca || "Nieznany"] = (g[e.sprzedawca || "Nieznany"] || 0) + e.kwota;
    });
    return Object.entries(g).sort((a, b) => b[1] - a[1]);
  }, [me]);

  const byMonth = useMemo(() => {
    const inc: Record<string, number> = {};
    const exp: Record<string, number> = {};
    safeTransactions.forEach((t) => {
      const k = t.data.slice(0, 7);
      if (t.kierunek === "przychód") inc[k] = (inc[k] || 0) + t.kwota;
      else if (t.kierunek === "wydatek") exp[k] = (exp[k] || 0) + t.kwota;
    });
    const months = [...new Set([...Object.keys(inc), ...Object.keys(exp)])].sort();
    return Array.from(months).map((m) => ({ month: m, income: inc[m] || 0, expenses: exp[m] || 0 }));
  }, [safeTransactions]);

  let internet = 0, stacjonarny = 0;
  me.forEach((t) => {
    if (t.kanal === "internet") internet += t.kwota;
    else stacjonarny += t.kwota;
  });

  const productMap = new Map<string, { kwota: number; liczba: number; kategoria: string }>();
  receiptItems.forEach((it) => {
    const c = productMap.get(it.nazwa) || { kwota: 0, liczba: 0, kategoria: it.kategoria };
    productMap.set(it.nazwa, { kwota: c.kwota + (it.ilość * it.cena), liczba: c.liczba + 1, kategoria: it.kategoria });
  });
  const produktyLista = Array.from(productMap.entries())
    .map(([produkt, v]) => ({ produkt, kwota: v.kwota, liczba: v.liczba, kategoria: v.kategoria }));
  const produktyNajczęstsze = [...produktyLista].sort((a, b) => b.liczba - a.liczba).slice(0, 10);
  const produktyNajdroższe = [...produktyLista].sort((a, b) => b.kwota - a.kwota).slice(0, 10);

  const balanceColor = ti >= te ? "text-[#22c55e]" : "text-[#ef4444]";

  const możliweOszczędności = useMemo(() => {
    const lista: Array<{ typ: string; nazwa: string; kwota: number; liczba: number; rekomendacja: string }> = [];
    byCategory.slice(0, 5).forEach(([nazwa, kwota]) => {
      const liczba = me.filter((e) => e.kategoria === nazwa).length;
      lista.push({
        typ: "kategoria",
        nazwa,
        kwota,
        liczba,
        rekomendacja: `Rozważ ograniczenie wydatków w kategorii ${nazwa} (${formatPLN(kwota)}  w wybranym miesiącu).`,
      });
    });
    produktyNajdroższe.slice(0, 5).forEach((p) => {
      lista.push({
        typ: "produkt",
        nazwa: p.produkt,
        kwota: p.kwota,
        liczba: p.liczba,
        rekomendacja: `Produkt ${p.produkt} kosztuje łącznie ${formatPLN(p.kwota)} – sprawdź tańsze alternatywy.`,
      });
    });
    return lista;
  }, [byCategory, produktyNajdroższe, me]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Analiza</h2>
          <p className="text-[#8a8a8a] text-sm">Wydatki, przychody, kategorie, sklepy, produkty i trendy</p>
        </div>
      </div>

      <input type="month" value={m} onChange={(e) => e.target.value && setMonth(e.target.value)} className="bg-[#141414] border border-[#2a2a2a] rounded-lg px-3 py-2" />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 text-center">
          <div className="text-xs font-bold text-[#ef4444] uppercase">Wydatki w miesiącu</div>
          <div className="text-3xl font-bold text-[#eaeaea]">{formatPLN(te)}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 text-center">
          <div className="text-xs font-bold text-[#22c55e] uppercase">Przychody w miesiącu</div>
          <div className="text-3xl font-bold text-[#eaeaea]">{formatPLN(ti)}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 text-center">
          <div className="text-xs font-bold text-[#e61e1e] uppercase">Bilans</div>
          <div className={"text-3xl font-bold " + balanceColor}>{formatPLN(ti - te)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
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
          <Card header="Wydatki według sklepów">
            <div className="p-4">
              {byShop.length ? (
                <div className="space-y-3">
                  {byShop.map(([sklep, kwota]) => (
                    <div key={sklep} className="flex justify-between items-center p-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e]">
                      <div className="flex-1">
                        <div className="font-bold text-[#eaeaea] text-sm">{sklep}</div>
                        <div className="text-xs text-[#8a8a8a]">{te > 0 ? ((kwota / te) * 100).toFixed(0) : "0"}% wydatków</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-[#e61e1e]">{formatPLN(kwota)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon={<Store size={32} strokeWidth={2} />} title="Brak danych" />
              )}
            </div>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <Card header="Internet vs sklepy stacjonarne">
            <div className="p-4">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="font-bold text-[#eaeaea] text-sm">Sklepy internetowe</div>
                  <div className="text-xs text-[#8a8a8a]">Zakupy przez internet</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-[#e61e1e]">{formatPLN(internet)}</div>
                </div>
              </div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="font-bold text-[#eaeaea] text-sm">Sklepy stacjonarne</div>
                  <div className="text-xs text-[#8a8a8a]">Zakupy w sklepach stacjonarnych</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-[#22c55e]">{formatPLN(stacjonarny)}</div>
                </div>
              </div>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Tooltip />
                    <Pie data={[
                      { name: "Internet", value: internet },
                      { name: "Stacjonarny", value: stacjonarny },
                    ].filter((d) => d.value > 0)} dataKey="value" nameKey="name" innerRadius={60} outerRadius={80} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </Card>
        </div>

        <div>
          <Card header="Produkty - najczęstsze i najdroższe">
            <div className="p-4 space-y-4">
              <div className="flex justify-between mb-2">
                <h3 className="font-bold text-[#eaeaea] text-sm">Najczęściej kupowane</h3>
                <ShoppingCart size={16} strokeWidth={2} />
              </div>
              {produktyNajczęstsze.length ? (
                <div className="space-y-2">
                  {produktyNajczęstsze.map((p) => (
                    <div key={p.produkt} className="flex justify-between items-center p-2 rounded-lg border border-[#2a2a2a] bg-[#1e1e1e]">
                      <div className="flex-1">
                        <div className="font-bold text-[#eaeaea] text-sm">{p.produkt}</div>
                        <div className="text-xs text-[#8a8a8a]">{p.kategoria} · {p.liczba} razy</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-[#eaeaea]">{formatPLN(p.kwota)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-4 text-[#8a8a8a] text-sm">Brak pozycji paragonów</div>
              )}
              <div className="flex justify-between mt-4">
                <h3 className="font-bold text-[#eaeaea] text-sm">Najdroższe produkty</h3>
                <CreditCard size={16} strokeWidth={2} />
              </div>
              {produktyNajdroższe.length ? (
                <div className="space-y-2">
                  {produktyNajdroższe.map((p) => (
                    <div key={p.produkt} className="flex justify-between items-center p-2 rounded-lg border border-[#2a2a2a] bg-[#1e1e1e]">
                      <div className="flex-1">
                        <div className="font-bold text-[#eaeaea] text-sm">{p.produkt}</div>
                        <div className="text-xs text-[#8a8a8a]">{p.kategoria} · {p.liczba} szt.</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-[#ef4444]">{formatPLN(p.kwota)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-4 text-[#8a8a8a] text-sm">Brak pozycji paragonów</div>
              )}
            </div>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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

      <Card header="Możliwe oszczędności">
        <div className="p-4">
          {możliweOszczędności.length ? (
            <div className="space-y-3">
              {możliweOszczędności.map((o, idx) => (
                <div key={idx} className="p-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e]">
                  <div className="flex justify-between mb-1">
                    <span className="text-xs font-bold text-[#f59e0b] uppercase">{o.typ}</span>
                    <span className="text-xs text-[#8a8a8a]">{formatPLN(o.kwota)}</span>
                  </div>
                  <div className="font-bold text-[#eaeaea] text-sm">{o.nazwa}</div>
                  <div className="text-xs text-[#8a8a8a] mt-1">{o.rekomendacja}</div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<TrendingUp size={32} strokeWidth={2} />} title="Brak rekomendacji" description="Dodaj więcej wydatków, aby zobaczyć sugestie oszczędności." />
          )}
        </div>
      </Card>

      {/* Sekcja bankowa - dane z ZESTAWIENIA (Firebase) */}
      {(() => {
        const bankTx = bankTransactions;
        if (!bankTx.length) return null;
        const kpi = computeBankKPI(bankTx);
        const cats: Record<string, number> = {};
        bankTx.filter((t: any) => t.kierunek === "wydatek" && !["Smart Saver","Transfer własny","Transfer rodzinny","Transfer bankowy","Spłata karty","Ignoruj"].includes(t.kategoria))
          .forEach((t) => { cats[t.kategoria] = (cats[t.kategoria] || 0) + t.kwota; });
        const months = [...new Set(bankTx.map((t: any) => t.data.slice(0, 7)).filter(Boolean))].sort();
        const ssByM = months.map((m) => bankTx.filter((t: any) => t.data.startsWith(m) && t.kategoria === "Smart Saver" && t.kierunek === "wydatek").reduce((s, r) => s + r.kwota, 0));
        const incByM = months.map((m) => bankTx.filter((t: any) => t.data.startsWith(m) && t.kierunek === "przychód" && !["Smart Saver","Transfer własny","Transfer rodzinny","Transfer bankowy","Spłata karty","Wypłata","Ignoruj"].includes(t.kategoria)).reduce((s, r) => s + r.kwota, 0));
        const expByM = months.map((m) => bankTx.filter((t: any) => t.data.startsWith(m) && t.kierunek === "wydatek" && !["Smart Saver","Transfer własny","Transfer rodzinny","Transfer bankowy","Spłata karty","Ignoruj"].includes(t.kategoria)).reduce((s, r) => s + r.kwota, 0));

        return (
          <Card header="Zestawienia bankowe (CSV)">
            <div className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4 text-center">
                  <div className="text-xs font-bold text-[#a78bfa] uppercase">Wypłata</div>
                  <div className="text-2xl font-bold text-[#eaeaea]">{formatPLN(kpi.payroll)}</div>
                </div>
                <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4 text-center">
                  <div className="text-xs font-bold text-[#22c55e] uppercase">Wpływy (bez transferów)</div>
                  <div className="text-2xl font-bold text-[#eaeaea]">{formatPLN(kpi.incomeAll)}</div>
                </div>
                <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4 text-center">
                  <div className="text-xs font-bold text-[#ef4444] uppercase">Realne wydatki</div>
                  <div className="text-2xl font-bold text-[#eaeaea]">{formatPLN(kpi.spendReal)}</div>
                </div>
                <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4 text-center">
                  <div className="text-xs font-bold text-[#38bdf8] uppercase">Smart Saver</div>
                  <div className="text-2xl font-bold text-[#eaeaea]">{formatPLN(kpi.smartSaverOut)}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={months.map((m, i) => ({ month: m, value: ssByM[i] }))}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                        <YAxis tickFormatter={(v) => formatPLN(v).replace("PLN", "")} tick={{ fontSize: 10 }} />
                        <Tooltip />
                        <Line type="monotone" dataKey="value" stroke="#38bdf8" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="text-[11px] text-[#8a8a8a] text-center mt-2">Smart Saver w czasie</p>
                </div>
                <div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={months.map((m, i) => ({ month: m, income: incByM[i], expenses: expByM[i] }))}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                        <YAxis tickFormatter={(v) => formatPLN(v).replace("PLN", "")} tick={{ fontSize: 10 }} />
                        <Tooltip />
                        <Bar name="Wpływy" dataKey="income" fill="#22c55e" radius={[4, 4, 0, 0]} />
                        <Bar name="Realne wydatki" dataKey="expenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="text-[11px] text-[#8a8a8a] text-center mt-2">Wpływy kontra realne wydatki</p>
                </div>
              </div>

              <div className="mt-6">
                <h3 className="text-xs font-bold text-[#8a8a8a] uppercase mb-3">Wydatki według kategorii (bank)</h3>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Tooltip />
                      <Pie
                        data={Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([n, v]) => ({ name: n, value: v }))}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={60}
                        outerRadius={80}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </Card>
        );
      })()}
      <PodzialWyciagu month={m} />
    </div>
  );
}
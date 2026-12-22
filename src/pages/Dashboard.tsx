// Notatnik Mamy – Pulpit (pages/Dashboard.tsx).
// Odczytuje dane wyłącznie ze wspólnego magazynu (useStore / @/lib/store).

import { useMemo } from "react";
import { useStore } from "@/lib/store";
import { formatPLN, formatDatePL } from "@/utils/format";
import { StatCard } from "@/components/ui/StatCard";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { LayoutDashboard, CreditCard, TrendingUp, PiggyBank, MinusCircle, FileText, Receipt, AlertTriangle, ShieldAlert, Clock, Calendar } from "lucide-react";

export default function Dashboard() {
  const { data } = useStore();
  const transactions = data.transactions || [];
  const obligations = data.obligations || [];
  const warranties = data.warranties || [];
  const templates = data.templates || [];
  const documents = data.documents || [];

  const expenses = transactions.filter((t) => t.kierunek === "wydatek" && t.status === "potwierdzony");
  const incomes = transactions.filter((t) => t.kierunek === "przychód" && t.status === "potwierdzony");
  const bills = transactions.filter((t) => (t.kategoria === "Rachunki i media" || t.kategoria === "Rachunki") && t.status === "potwierdzony");

  const totalExpenses = expenses.reduce((a, e) => a + e.kwota, 0);
  const totalIncomes = incomes.reduce((a, i) => a + i.kwota, 0);
  const balance = totalIncomes - totalExpenses;
  const totalDebts = obligations.reduce((a, d) => a + (d.pozostałeRat || d.saldo || 0), 0);
  const totalSavings = transactions
    .filter((t) => t.kierunek === "oszczędności" || (t.kategoria === "Oszczędności" && t.kierunek === "przychód"))
    .reduce((a, t) => a + t.kwota, 0);

  const recentExpenses = [...expenses].slice(0, 5);
  const upcomingBills = [...bills].slice(0, 5);
  const documentsDoUzupełnienia = (documents as any[]).filter((d) => d.status === "do_uzupelnienia");

  // Płatności w 7 dni (z szablonów rachunków i zobowiązań)
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const in7Days = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const upcomingPayments = useMemo(() => {
    const items: Array<{ nazwa: string; kwota: number; data: string; typ: string }> = [];
    // Ze szablonów raczunków (recurring templates) - dzień płatności w tym miesiącu
    templates.forEach((t) => {
      if (!t.aktywny) return;
      const year = today.getFullYear();
      const month = today.getMonth();
      const due = new Date(year, month, t.dzieńPłatności);
      if (due >= today && due <= new Date(in7Days)) {
        items.push({ nazwa: t.nazwa, kwota: t.kwota, data: due.toISOString().slice(0, 10), typ: "rachunek" });
      }
    });
    // Z zobowiązań (harmonogram rat)
    obligations.forEach((o) => {
      o.harmonogram?.forEach((inst) => {
        if ((inst.status === "oczekuje" || inst.status === "zaległa") && inst.data >= todayStr && inst.data <= in7Days) {
          items.push({ nazwa: o.nazwa + " (rata " + inst.numer + ")", kwota: inst.kwota, data: inst.data, typ: "rata" });
        }
      });
    });
    return items.sort((a, b) => a.data.localeCompare(b.data));
  }, [templates, obligations, todayStr, in7Days]);

  // Wygasające gwarancje (≤30 dni)
  const expiringWarranties = useMemo(() => {
    const now = new Date();
    const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    return warranties.filter((w) => {
      const daysLeft = Math.ceil((new Date(w.dataWygaśnięcia).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      return daysLeft <= 30 && daysLeft >= 0;
    }).sort((a, b) => a.dataWygaśnięcia.localeCompare(b.dataWygaśnięcia));
  }, [warranties]);

  // Najbliższy koniec umowy/kredytu
  const upcomingObligationEnd = useMemo(() => {
    const now = new Date();
    const future = obligations.filter((o) => new Date(o.dataKońca) >= now);
    if (future.length === 0) return null;
    return future.sort((a, b) => new Date(a.dataKońca).getTime() - new Date(b.dataKońca).getTime())[0];
  }, [obligations]);

  // Wydatki wg kategorii
  const expensesByCategory = useMemo(() => {
    const g: Record<string, number> = {};
    expenses.forEach((e) => {
      g[e.kategoria] = (g[e.kategoria] || 0) + e.kwota;
    });
    return Object.entries(g).sort((a, b) => b[1] - a[1]);
  }, [expenses]);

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
                        <div className="font-bold text-[#eaeaea] text-sm">{e.sprzedawca || e.kategoria || "Transakcja"}</div>
                        <div className="text-xs text-[#8a8a8a]">{formatDatePL(e.data)} {e.sprzedawca ? " · " + e.sprzedawca : ""}</div>
                        <Badge variant="expense">{e.kategoria}</Badge>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-[#ef4444]">-{formatPLN(e.kwota)}</div>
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
          <Card header="Płatności w 7 dni">
            <div className="p-4">
              {upcomingPayments.length ? (
                <div className="space-y-3">
                  {upcomingPayments.map((p) => (
                    <div key={p.data + p.nazwa} className="flex items-center justify-between p-3 rounded-xl border border-[#2a2a2a] bg-[#141414]/50">
                      <div className="flex-1">
                        <div className="font-bold text-[#eaeaea] text-sm">{p.nazwa}</div>
                        <div className="text-xs text-[#8a8a8a]">{formatDatePL(p.data)} · {p.typ}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-[#e61e1e]">{formatPLN(p.kwota)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon={<Clock size={32} strokeWidth={2} />} title="Brak płatności" description="Brak nadchodzących płatności w ciągu 7 dni." />
              )}
            </div>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card header="Wydatki według kategorii">
            <div className="p-4">
              {expensesByCategory.length ? (
                <div className="space-y-3">
                  {expensesByCategory.map(([kat, kwota]) => (
                    <div key={kat} className="flex justify-between items-center p-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e]">
                      <div className="flex-1">
                        <div className="font-bold text-[#eaeaea] text-sm">{kat}</div>
                        <div className="text-xs text-[#8a8a8a]">{totalExpenses > 0 ? ((kwota / totalExpenses) * 100).toFixed(0) : "0"}%</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-[#ef4444]">{formatPLN(kwota)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon={<Badge variant="expense">-</Badge>} title="Brak wydatków" />
              )}
            </div>
          </Card>
        </div>

        <div>
          <Card header="Wygasające gwarancje (≤30 dni)">
            <div className="p-4">
              {expiringWarranties.length ? (
                <div className="space-y-3">
                  {expiringWarranties.map((w) => {
                    const daysLeft = Math.ceil((new Date(w.dataWygaśnięcia).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
                    const color = daysLeft <= 7 ? "text-[#ef4444]" : "text-[#f59e0b]";
                    return (
                      <div key={w.id} className="flex items-center justify-between p-3 rounded-xl border border-[#2a2a2a] bg-[#141414]/50">
                        <div className="flex-1">
                          <div className="font-bold text-[#eaeaea] text-sm">{w.produkt}</div>
                          <div className="text-xs text-[#8a8a8a]">{w.sklep} · wygasa za {daysLeft} dni</div>
                        </div>
                        <div className="text-right">
                          <div className={"font-bold " + color}>{daysLeft} dni</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState icon={<ShieldAlert size={32} strokeWidth={2} />} title="Brak wygasań" description="Brak gwarancji wygasających w ciągu 30 dni." />
              )}
            </div>
          </Card>
        </div>
      </div>

      {upcomingObligationEnd && (
        <Card header="Najbliższy koniec umowy/kredytu" className="border-[#e61e1e]/50">
          <div className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <div className="font-bold text-[#eaeaea] text-sm">{upcomingObligationEnd.nazwa}</div>
                <div className="text-xs text-[#8a8a8a]">{upcomingObligationEnd.typ === "kredyt" ? "Kredyt" : "Umowa"} · pozostało rat: {upcomingObligationEnd.pozostałeRat}</div>
              </div>
              <div className="text-right">
                <div className="font-bold text-[#e61e1e]">{formatDatePL(upcomingObligationEnd.dataKońca)}</div>
              </div>
            </div>
          </div>
        </Card>
      )}

      <Card header="Do uzupełnienia" className="border-[#f59e0b]/50">
        <div className="p-4">
          {documentsDoUzupełnienia.length > 0 ? (
            <div className="space-y-2">
              {documentsDoUzupełnienia.map((d) => (
                <div key={d.id} className="flex items-center justify-between p-2 rounded-lg border border-[#f59e0b]/30 bg-[#3a2a1f]/40">
                  <div className="flex-1">
                    <div className="text-xs font-bold text-[#fbbf24] uppercase">{d.typ}</div>
                    <div className="text-sm text-[#eaeaea]">{d.nazwaPliku || d.sprzedawca || d.nazwa || "Rekord"}</div>
                    <div className="text-[10px] text-[#f59e0b]">{d._komunikatWalidacji || "Wymaga uzupełnienia wymaganych pól"}</div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded border border-[#f59e0b]/50 text-[#fbbf24]">do uzupełnienia</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-4 text-[#8a8a8a] text-sm">Wszystkie rekordy są uzupełnione</div>
          )}
        </div>
      </Card>
    </div>
  );
}
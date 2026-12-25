// Notatnik Mamy – Budet (pages/Budget.tsx).
import { useState, useMemo } from "react";
import { useStore } from "@/lib/store";
import { computeBudget } from "@/lib/engine";
import { formatPLN, formatDatePL } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { AlertCircle, CheckCircle2, RefreshCw, Wallet, Activity, CreditCard } from "lucide-react";
import { computeBankKPI, EXCLUDED_FROM_REAL, EXCLUDED_FROM_INCOME, computeBudgetBank, computeFamilyTransfers, getExpenses, getIncomes } from "@/lib/bankAggregates";

export default function Budget() {
  const { data, bankTransactions, add } = useStore();
  const documents = data.documents || [];
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [saving, setSaving] = useState(false);

  const mergedTx = useMemo(
    () => [...getExpenses(data.transactions || [], bankTransactions, documents), ...getIncomes(data.transactions || [], bankTransactions, documents)],
    [data.transactions, bankTransactions, documents]
  );

  const budget = useMemo(
    () => computeBudget(month, { transactions: mergedTx, templates: data.templates, obligations: data.obligations, warranties: data.warranties }),
    [month, mergedTx, data.templates, data.obligations, data.warranties]
  );

  const handleRecalculate = async () => {
    setSaving(true);
    try {
      await add("budgetSnapshots" as any, {
        miesiąc: month,
        czasPrzeliczenia: new Date().toISOString(),
        prognozowanePrzychody: budget.prognozowanePrzychody,
        wydatkiCykliczne: budget.wydatkiCykliczne,
        raty: budget.raty,
        rachunki: budget.rachunki,
        pozostałyBudżet: budget.pozostałyBudżet,
        liczbaPominiętych: budget.liczbaPominiętych,
      } as any);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Budet</h2>
          <p className="text-[#8a8a8a] text-sm">Spodziewane przychody minus wydatki cykliczne, raty i rachunki w danym miesicu</p>
        </div>
        <div className="flex gap-2">
          <Input label="Miesic" type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="flex-1" />
          <Button variant="primary" onClick={handleRecalculate} disabled={saving} size="sm">
            {saving ? <RefreshCw size={14} className="animate-spin" /> : <CheckCircle2 size={14} />} Przelicz
          </Button>
        </div>
      </div>

      {(budget as any).liczbaPominiętych > 0 && (
        <div className="rounded-xl border border-[#f59e0b]/30 bg-[#3a2a1f]/30 p-3">
          <div className="flex items-start gap-2 text-xs text-[#f59e0b] font-bold">
            <AlertCircle size={14} className="mr-1 shrink-0" />
            <span>{(budget as any).liczbaPominiętych} rekord(ów) o statusie "do uzupełnienia" zostało pominiętych w obliczeniach.</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="text-center p-5">
          <div className="text-xs font-bold text-[#22c55e] uppercase">Prognozowane przychody</div>
          <div className="text-2xl font-bold text-[#eaeaea]">{formatPLN(budget.prognozowanePrzychody)}</div>
        </Card>
        <Card className="text-center p-5">
          <div className="text-xs font-bold text-[#ef4444] uppercase">Wydatki cykliczne</div>
          <div className="text-2xl font-bold text-[#eaeaea]">{formatPLN(budget.wydatkiCykliczne)}</div>
        </Card>
        <Card className="text-center p-5">
          <div className="text-xs font-bold text-[#e61e1e] uppercase">Raty zobowiza</div>
          <div className="text-2xl font-bold text-[#eaeaea]">{formatPLN(budget.raty)}</div>
        </Card>
        <Card className="text-center p-5">
          <div className="text-xs font-bold text-[#e61e1e] uppercase">Rachunki w miesicu</div>
          <div className="text-2xl font-bold text-[#eaeaea]">{formatPLN(budget.rachunki)}</div>
        </Card>
        <Card className="text-center p-5 border-[#22c55e]">
          <div className="text-xs font-bold text-[#22c55e] uppercase">Pozostay budet</div>
          <div className="text-3xl font-bold text-[#22c55e]">{formatPLN((budget as any).pozostałyBudżet)}</div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card header="Nadchodzce wydatki">
          <div className="p-4">
            {(budget as any).nadchodzące.length ? (
              <div className="space-y-2">
                {(budget as any).nadchodzące.map((n: any) => (
                  <div key={n.data + n.nazwa} className="flex justify-between p-2 rounded-lg border border-[#2a2a2a] bg-[#1e1e1e]">
                    <div>
                      <div className="font-bold text-[#eaeaea] text-sm">{n.nazwa}</div>
                      <div className="text-[11px] text-[#8a8a8a]">{formatDatePL(n.data)} · {n.typ}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-[#ef4444]">-{formatPLN(n.kwota)}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={<Badge variant="default">-</Badge>} title="Brak nadchodzcych wydatków" />
            )}
          </div>
        </Card>
        <Card header="Pominite rekordy (do uzupenienia)">
          <div className="p-4">
            {(budget as any).pominięte.length ? (
              <div className="space-y-2">
                {(budget as any).pominięte.map((t: any) => (
                  <div key={t.id} className="flex justify-between p-2 rounded-lg border border-[#2a2a2a] bg-[#1e1e1e]">
                    <div className="text-[#eaeaea] text-sm">{t.sprzedawca || t.kategoria}</div>
                    <div className="text-right text-[11px] text-[#f59e0b]">do uzupenienia</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-4 text-[#8a8a8a] text-sm">Wszystkie rekordy potwierdzone</div>
            )}
          </div>
        </Card>
      </div>

      {/* Sekcja bankowa - realne dane z ZESTAWIENIA (Firebase) */}
      {(() => {
        const bankTx = bankTransactions || [];
        if (!bankTx.length) return null;
        const kpi = computeBankKPI(bankTx);
        const familyTx = bankTx.filter((t: any) => t.kategoria === "Transfer rodzinny");
        const family = computeFamilyTransfers(bankTx);
        const familyIn = family.wplywy;
        const familyOut = family.wyplywy;
        const bankMonth = computeBudgetBank(
          { manualTransactions: data.transactions || [], bankTransactions, documents },
          month
        );

        return (
          <Card header="Dane bankowe w budżecie">
            <div className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4 text-center">
                  <div className="text-xs font-bold text-[#a78bfa] uppercase">Wypłata (NOVIA)</div>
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card header="Transfery rodzinne w budżecie">
                  <div className="p-4 space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-[#8a8a8a]">Łączne wpływy rodzinne:</span>
                      <span className="font-bold text-[#22c55e]">{formatPLN(familyIn)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-[#8a8a8a]">Łączne wypływy rodzinne:</span>
                      <span className="font-bold text-[#ef4444]">{formatPLN(familyOut)}</span>
                    </div>
                    <div className="flex justify-between text-sm pt-2 border-t border-[#2a2a2a]">
                      <span className="text-[#8a8a8a]">Bilans transferów:</span>
                      <span className={`font-bold ${familyIn - familyOut >= 0 ? "text-[#22c55e]" : "text-[#ef4444]"}`}>
                        {formatPLN(familyIn - familyOut)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-[#8a8a8a]">Liczba operacji:</span>
                      <span className="font-bold text-[#eaeaea]">{familyTx.length}</span>
                    </div>
                    <p className="text-[11px] text-[#8a8a8a] mt-3">Transfery rodzinne są wyłączone z realnych wydatków w obliczeniach budżetu.</p>
                  </div>
                </Card>

                <Card header="Realne wydatki (bez transferów)">
                  <div className="p-4 space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-[#8a8a8a]">Wydatki konsumpcyjne:</span>
                      <span className="font-bold text-[#ef4444]">{formatPLN(kpi.spendReal)}</span>
                    </div>
                    <div className="flex justify-between text-sm pt-2 border-t border-[#2a2a2a]">
                      <span className="text-[#8a8a8a]">Procent budżetu:</span>
                      <span className="font-bold text-[#eaeaea]">
                        {kpi.incomeAll > 0 ? ((kpi.spendReal / kpi.incomeAll) * 100).toFixed(0) : "0"}%
                      </span>
                    </div>
                  </div>
                </Card>

                <Card header="Realne wydatki z banku wg kategorii (miesiąc)">
                  <div className="p-4 space-y-2">
                    {bankMonth.wydatkiWgKategorii.length ? (
                      <div className="space-y-1">
                        {bankMonth.wydatkiWgKategorii.slice(0, 8).map((c) => (
                          <div key={c.kategoria} className="flex justify-between text-sm p-1 rounded-lg border border-[#2a2a2a]/50 bg-[#1e1e1e]/40">
                            <span className="text-[#eaeaea]">{c.kategoria}</span>
                            <span className="font-bold text-[#ef4444] text-right">{formatPLN(c.kwota)}</span>
                          </div>
                        ))}
                        {bankMonth.wydatkiWgKategorii.length > 8 && (
                          <div className="text-[11px] text-[#8a8a8a] text-center mt-1">i {bankMonth.wydatkiWgKategorii.length - 8} pozostałe kategorie</div>
                        )}
                      </div>
                    ) : (
                      <div className="text-center py-3 text-[#8a8a8a] text-sm">Brak realnych wydatków z banku w tym miesiącu.</div>
                    )}
                    <div className="flex justify-between text-sm pt-2 border-t border-[#2a2a2a]">
                      <span className="text-[#8a8a8a]">Razem realne wydatki (bank):</span>
                      <span className="font-bold text-[#ef4444]">{formatPLN(bankMonth.wydatkiRzeczywiste)}</span>
                    </div>
                    <p className="text-[11px] text-[#8a8a8a] mt-2">Kategorie pochodzą z ZESTAWIENIA. Transfery i Smart Saver nie zużywają budżetu konsumpcyjnego.</p>
                  </div>
                </Card>
              </div>
            </div>
          </Card>
        );
      })()}
    </div>
  );
}
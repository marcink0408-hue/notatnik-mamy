// Notatnik Mamy – Umowy i kredyty (pages/UmowyKredyty.tsx).
// Widok tylko do odczytu zobowiązań (umowy/kredyty) z centralnego magazynu.
// Nie posiada własnego formularza dodawania ani edycji – obsługuje to zakładka Długi.
import { useCallback, useMemo } from "react";
import { useStore } from "@/lib/store";
import { formatPLN, formatDatePL } from "@/utils/format";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { FileText } from "lucide-react";

export default function UmowyKredyty() {
  const { data } = useStore();
  const obligations = data.obligations || [];

  const totalDebt = useMemo(
    () => obligations.reduce((a, d) => a + (d.pozostałeRat || d.saldo || 0), 0),
    [obligations]
  );
  const totalOriginal = useMemo(
    () => obligations.reduce((a, d) => a + d.saldo, 0),
    [obligations]
  );
  const paidCount = useMemo(
    () => obligations.filter((d) => (d.pozostałeRat || 0) <= 0).length,
    [obligations]
  );
  const activeCount = useMemo(
    () => obligations.filter((d) => (d.pozostałeRat || 0) > 0).length,
    [obligations]
  );

  const overallPct = useMemo(
    () => (totalOriginal > 0 ? Math.round(((totalOriginal - totalDebt) / totalOriginal) * 100) : 0),
    [totalDebt, totalOriginal]
  );

  const handleView = useCallback((id: string) => {
    const d = obligations.find((x) => x.id === id);
    if (!d) return;
    alert(
      `Szczegóły zobowiązania:\nNazwa: ${d.nazwa}\nTyp: ${d.typ === "kredyt" ? "Kredyt" : "Umowa"}\nKwota początkowa: ${formatPLN(d.saldo)}\nPozostało: ${formatPLN(d.pozostałeRat || d.saldo)}\nLiczba rat: ${d.liczbaRat}\nPozostałe raty: ${d.pozostałeRat}\nData końca: ${formatDatePL(d.dataKońca)}\nOpis: ${d.opis || "–"}`
    );
  }, [obligations]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Umowy i kredyty</h2>
          <p className="text-[#8a8a8a] text-sm">
            Przegląd zobowiązań – umowy i kredyty. Edycja i dodawanie dostępne w zakładce Długi.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-5 text-center">
          <div className="text-xs font-bold text-[#8a8a8a] uppercase">Wszystkie zobowiązania</div>
          <div className="text-2xl font-bold text-[#eaeaea]">{obligations.length}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-5 text-center">
          <div className="text-xs font-bold text-[#8a8a8a] uppercase">Aktywne</div>
          <div className="text-2xl font-bold text-[#eaeaea]">{activeCount}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-5 text-center">
          <div className="text-xs font-bold text-[#8a8a8a] uppercase">Spłacone</div>
          <div className="text-2xl font-bold text-[#22c55e]">{paidCount}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-5 text-center">
          <div className="text-xs font-bold text-[#8a8a8a] uppercase">Do spłaty</div>
          <div className="text-2xl font-bold text-[#ef4444]">{formatPLN(totalDebt)}</div>
        </div>
      </div>

      {overallPct > 0 && (
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#8a8a8a] uppercase">Ogólny postęp spłaty</span>
            <span className="text-sm font-bold text-[#eaeaea]">{overallPct}%</span>
          </div>
          <div className="w-full bg-[#1e1e1e] rounded-full h-2 border border-[#2a2a2a]">
            <div
              className="bg-[#e61e1e] h-2 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(overallPct, 100)}%` }}
            />
          </div>
        </div>
      )}

      <Card header="Lista umów i kredytów">
        <div className="p-4 space-y-4">
          {obligations.length > 0 ? (
            obligations.map((d) => {
              const isFullyPaid = (d.pozostałeRat || 0) <= 0;
              const pct = d.saldo > 0 ? Math.min(((d.saldo - (d.pozostałeRat || 0)) / d.saldo) * 100, 100) : 0;
              return (
                <div key={d.id} className="p-4 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e]">
                  <div className="flex justify-between mb-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <div className="font-bold text-[#eaeaea] text-sm">{d.nazwa}</div>
                        <Badge
                          variant={d.typ === "kredyt" ? "default" : "secondary"}
                          className="text-[10px]"
                        >
                          {d.typ === "kredyt" ? "Kredyt" : "Umowa"}
                        </Badge>
                      </div>
                      <div className="text-xs text-[#8a8a8a]">
                        {d.opis ? "Opis: " + d.opis : "–"} · Data końca:
                        {formatDatePL(d.dataKońca)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div
                        className={
                          isFullyPaid
                            ? "font-bold text-[#22c55e]"
                            : "font-bold text-[#eaeaea]"
                        }
                      >
                        {isFullyPaid ? "SPŁACONY" : formatPLN(d.pozostałeRat || d.saldo)}
                      </div>
                      <div className="text-xs text-[#8a8a8a]">Początkowe: {formatPLN(d.saldo)}</div>
                    </div>
                  </div>
                  <div className="w-full bg-[#0a0a0a] rounded-full h-1.5 border border-[#2a2a2a] mt-3">
                    <div
                      className="bg-[#22c55e] h-1.5 rounded-full transition-all duration-500"
                      style={{ width: `${pct.toFixed(0)}%` }}
                    />
                  </div>
                  <div className="text-xs text-[#8a8a8a] mt-1 flex justify-between">
                    <span>{pct.toFixed(0)}% spłacone</span>
                    <span>{formatPLN(d.pozostałeRat || d.saldo)} pozostało</span>
                  </div>
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => handleView(d.id)}
                      className="inline-flex items-center gap-1.5 justify-center rounded-xl border border-[#2a2a2a] bg-[#141414] px-3 py-1.5 text-xs font-bold text-[#eaeaea] transition-all hover:bg-[#1e1e1e] hover:border-[#e61e1e]/50"
                    >
                      <FileText size={14} className="mr-1" /> Podgląd
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-center py-8 text-[#8a8a8a] text-sm">
              Brak zapisanych umów i kredytów
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
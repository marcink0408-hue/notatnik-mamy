// Notatnik Mamy – Kalendarz (pages/Calendar.tsx).
// Odczytuje dane wyłącznie ze wspólnego magazynu (useStore / @/lib/store).
// Terminy rachunków, rat, końców gwarancji i umów.

import { useMemo } from "react";
import { useStore } from "@/lib/store";
import { toLocalYMD } from "@/utils/date";
import { formatPLN, formatDatePL } from "@/utils/format";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Badge } from "@/components/ui/Badge";
import { Calendar as CalendarIcon, Clock, ShieldAlert, FileText, AlertCircle } from "lucide-react";

export default function Calendar() {
  const { data } = useStore();
  const templates = data.templates || [];
  const obligations = data.obligations || [];
  const warranties = data.warranties || [];
  const transactions = data.transactions || [];

  const today = new Date();
  const todayStr = toLocalYMD(today);

  // Wszystkie nadchodzące terminy
  const upcoming = useMemo(() => {
    const items: Array<{ nazwa: string; data: string; kwota?: number; typ: "rachunek" | "rata" | "gwarancja" | "umowa"; opis?: string }> = [];

    // Rachunki (templates) - dzień płatności w najbliższych 6 miesiącach
    templates.forEach((t) => {
      if (!t.aktywny) return;
      for (let i = 0; i < 6; i++) {
        const d = new Date(today.getFullYear(), today.getMonth() + i, t.dzieńPłatności);
        if (toLocalYMD(d) >= toLocalYMD(today)) {
          items.push({
            nazwa: t.nazwa,
            data: toLocalYMD(d),
            kwota: t.kwota,
            typ: "rachunek",
            opis: t.sprzedawca,
          });
          break;
        }
      }
    });

    // Raty (obligations harmonogram)
    obligations.forEach((o) => {
      o.harmonogram?.forEach((inst: any) => {
        if (inst.status !== "zapłacona") {
          items.push({
            nazwa: o.liczbaRat > 1 ? o.nazwa + " – rata " + inst.numer : o.nazwa,
            data: inst.data,
            kwota: inst.kwota,
            typ: "rata",
            opis: inst.data < todayStr ? "Po terminie – oznacz w Imporcie" : "Oczekuje",
          });
        }
      });
    });

    // Gwarancje (data wygaśnięcia)
    warranties.forEach((w) => {
      items.push({
        nazwa: w.produkt + " – gwarancja",
        data: w.dataWygaśnięcia,
        typ: "gwarancja",
        opis: w.sklep,
      });
    });

    // Umowy (data końca)
    obligations.forEach((o) => {
      if (o.typ === "umowa") {
        items.push({
          nazwa: o.nazwa + " – koniec umowy",
          data: o.dataKońca,
          typ: "umowa",
          opis: "Koniec umowy",
        });
      }
    });

    return items.sort((a, b) => a.data.localeCompare(b.data));
  }, [templates, obligations, warranties, todayStr]);

  // Grupowanie po dacie
  const byDate = useMemo(() => {
    const g: Record<string, typeof upcoming> = {};
    upcoming.forEach((u) => {
      if (!g[u.data]) g[u.data] = [];
      g[u.data].push(u);
    });
    return Object.entries(g).sort((a, b) => a[0].localeCompare(b[0]));
  }, [upcoming]);

  const overdue = upcoming.filter((u) => u.data < todayStr);
  const upcoming7 = upcoming.filter((u) => u.data >= todayStr && u.data <= toLocalYMD(new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000)));

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Kalendarz</h2>
          <p className="text-[#8a8a8a] text-sm">Terminy rachunków, rat, końców gwarancji i umów</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 text-center">
          <div className="text-xs font-bold text-[#e61e1e] uppercase">Przeterminowane</div>
          <div className="text-3xl font-bold text-[#eaeaea]">{overdue.length}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 text-center">
          <div className="text-xs font-bold text-[#f59e0b] uppercase">W 7 dni</div>
          <div className="text-3xl font-bold text-[#eaeaea]">{upcoming7.length}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 text-center">
          <div className="text-xs font-bold text-[#eaeaea] uppercase">Wszystkie terminy</div>
          <div className="text-3xl font-bold text-[#eaeaea]">{upcoming.length}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 text-center">
          <div className="text-xs font-bold text-[#fbbf24] uppercase">Następny termin</div>
          <div className="text-3xl font-bold text-[#eaeaea]">{upcoming.length > 0 ? formatDatePL(upcoming[0].data) : "–"}</div>
        </div>
      </div>

      {overdue.length > 0 && (
        <Card header="Przeterminowane" className="border-[#ef4444]/50">
          <div className="p-4 space-y-3">
            {overdue.map((u) => (
              <div key={u.data + u.nazwa} className="flex items-center justify-between p-3 rounded-xl border border-[#ef4444]/30 bg-[#2a1f1f]/40">
                <div className="flex-1">
                  <div className="font-bold text-[#eaeaea] text-sm">{u.nazwa}</div>
                  <div className="text-xs text-[#8a8a8a]">{formatDatePL(u.data)} · {u.typ}</div>
                  {u.opis && <div className="text-[10px] text-[#8a8a8a]">{u.opis}</div>}
                </div>
                <div className="text-right">
                  <div className="font-bold text-[#ef4444]">{u.kwota ? formatPLN(u.kwota) : "–"}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card header="Nadchodzące terminy">
            <div className="p-4">
              {byDate.length ? (
                <div className="space-y-4">
                  {byDate.map(([data, items]) => (
                    <div key={data} className="space-y-2">
                      <div className="px-4 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e]">
                        <div className="font-bold text-[#eaeaea] text-sm">{formatDatePL(data)}</div>
                      </div>
                      {items.map((u) => (
                        <div key={u.data + u.nazwa} className="flex items-center justify-between px-4 py-2 rounded-lg border border-[#2a2a2a]/50 bg-[#141414]">
                          <div className="flex-1">
                            <div className="text-sm text-[#eaeaea]">{u.nazwa}</div>
                            <div className="text-xs text-[#8a8a8a]">{u.typ}{u.opis ? " · " + u.opis : ""}</div>
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-[#eaeaea]">{u.kwota ? formatPLN(u.kwota) : "–"}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon={<CalendarIcon size={32} strokeWidth={2} />} title="Brak terminów" description="Brak nadchodzących terminów rachunków, rat, gwarancji ani umów." />
              )}
            </div>
          </Card>
        </div>

        <div>
          <Card header="Typy terminów">
            <div className="p-4 space-y-4">
              <div className="flex justify-between items-center p-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e]">
                <div className="flex-1">
                  <div className="font-bold text-[#eaeaea] text-sm">Rachunki cykliczne</div>
                </div>
                <div className="text-right font-bold text-[#eaeaea]">{templates.filter((t: any) => t.aktywny).length}</div>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e]">
                <div className="flex-1">
                  <div className="font-bold text-[#eaeaea] text-sm">Raty kredytów</div>
                </div>
                <div className="text-right font-bold text-[#eaeaea]">{obligations.reduce((a: number, o: any) => a + o.harmonogram.filter((i: any) => i.status !== "zapłacona").length, 0)}</div>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e]">
                <div className="flex-1">
                  <div className="font-bold text-[#eaeaea] text-sm">Gwarancje</div>
                </div>
                <div className="text-right font-bold text-[#eaeaea]">{warranties.length}</div>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e]">
                <div className="flex-1">
                  <div className="font-bold text-[#eaeaea] text-sm">Umowy</div>
                </div>
                <div className="text-right font-bold text-[#eaeaea]">{obligations.filter((o: any) => o.typ === "umowa").length}</div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

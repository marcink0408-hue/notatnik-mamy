import { useState } from "react";
import { useStore } from "@/lib/store";
import { Card } from "@/components/ui/Card";
import { formatPLN } from "@/utils/format";
import { ekonomicznaKategoria, getExpenses, getIncomes } from "@/lib/bankAggregates";

const GROUPS: Array<[string, string]> = [
  ["realny_wydatek", "Wydatki"], ["wynagrodzenie", "Wynagrodzenie"], ["realny_przychod", "Inne przychody"],
  ["oszczednosci", "Oszczędności"], ["transfer_rodzinny", "Transfery rodzinne"], ["przelew_wlasny", "Przelewy własne i bankowe"],
  ["obsluga_dlugu", "Spłata karty"], ["niejednoznaczne", "Pominięte"],
];

/** Każda operacja trafia do dokładnie jednej grupy. */
export default function PodzialWyciagu({ month }: { month: string }) {
  const { data, bankTransactions } = useStore();
  const [group, setGroup] = useState("realny_wydatek");
  const [q, setQ] = useState("");
  const manual = data.transactions || [], docs = data.documents || [];
  // Bank w całości, z wpisów ręcznych tylko te, które wchodzą do sum.
  const hand = [...getIncomes(manual, bankTransactions, docs), ...getExpenses(manual, bankTransactions, docs)].filter((t) => t._source === "manual");
  const rows: any[] = [...bankTransactions.filter((t: any) => t.kwota), ...hand].filter((t) => t.data.startsWith(month));
  const classOf = (t: any) => ekonomicznaKategoria(t);
  const total = (list: any[], kierunek: string) => list.filter((t) => t.kierunek === kierunek).reduce((s, t) => s + Math.abs(t.kwota || 0), 0);
  const list = rows.filter((t) => classOf(t) === group && `${t.sprzedawca} ${t.opis} ${t.kategoria}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.data.localeCompare(a.data));

  return (
    <Card header={`Podział operacji – ${month} (${rows.length})`}>
      <div className="p-4 space-y-3">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {GROUPS.map(([key, label]) => {
            const g = rows.filter((t) => classOf(t) === key);
            return (
              <button key={key} onClick={() => setGroup(key)} className={`text-left rounded-xl border p-3 ${group === key ? "border-[#e61e1e]" : "border-[#2a2a2a]"}`}>
                <div className="text-xs font-bold text-[#8a8a8a]">{label} ({g.length})</div>
                <div className="text-sm font-bold text-[#22c55e]">+{formatPLN(total(g, "przychód"))}</div>
                <div className="text-sm font-bold text-[#ef4444]">−{formatPLN(total(g, "wydatek"))}</div>
              </button>
            );
          })}
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Szukaj" className="w-full bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg px-3 py-2" />
        <div className="max-h-96 overflow-y-auto">
          {list.map((t: any) => (
            <div key={(t._source || "bank") + t.id} className="flex gap-2 py-1 border-b border-[#2a2a2a] text-sm">
              <span className="text-[#8a8a8a]">{t.data.slice(5)}</span>
              <span className="flex-1">{t.sprzedawca || t.opis}<span className="text-[#8a8a8a]"> · {t.kategoria}{t._source === "manual" ? " · ręcznie" : ""}</span></span>
              <b className={t.kierunek === "przychód" ? "text-[#22c55e]" : ""}>{t.kierunek === "przychód" ? "+" : "−"}{formatPLN(Math.abs(t.kwota))}</b>
            </div>
          ))}
          {!list.length && <p className="text-sm text-[#8a8a8a]">Brak operacji w tej grupie.</p>}
        </div>
      </div>
    </Card>
  );
}

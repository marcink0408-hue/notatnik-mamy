import { useState } from "react";
import { useStore } from "@/lib/store";
import { isRealExpense, isPayroll, isRealIncome } from "@/lib/bankAggregates";
import { Card, input, btn } from "./ui";
import { addMonths, isImportedCopy, ymd, zl } from "./logic";

const Bar = ({ value, max, color }: { value: number; max: number; color: string }) => (
  <div className={`h-2 rounded ${color}`} style={{ width: `${max ? Math.max(1, (value / max) * 100) : 0}%` }} />
);

export default function History() {
  const { data, bankTransactions, remove, exportAll } = useStore();
  const now = ymd(new Date()).slice(0, 7);
  const [month, setMonth] = useState(now);
  const [q, setQ] = useState("");
  const manual = data.transactions.filter((t: any) => !isImportedCopy(t) && t.status !== "do_uzupelnienia" && t.kierunek !== "przelew").map((t: any) => ({ ...t, manual: true }));
  const bank: any[] = bankTransactions;
  const expenses = [...bank.filter(isRealExpense), ...manual.filter((t: any) => t.kierunek === "wydatek")];
  const incomes = [...bank.filter((t) => isRealIncome(t) || isPayroll(t)), ...manual.filter((t: any) => t.kierunek === "przychód")];
  const total = (rows: any[], m: string) => rows.filter((r) => r.data.startsWith(m)).reduce((s, r) => s + r.kwota, 0);
  const months = [5, 4, 3, 2, 1, 0].map((i) => addMonths(now, -i)).map((m) => ({ m, out: total(expenses, m), in: total(incomes, m) }));
  const max = Math.max(...months.map((x) => Math.max(x.in, x.out)));
  const cats = new Map<string, number>();
  expenses.filter((r) => r.data.startsWith(month)).forEach((r) => cats.set(r.kategoria, (cats.get(r.kategoria) || 0) + r.kwota));
  const top = [...cats].sort((a, b) => b[1] - a[1]);
  const list = [...bank, ...manual].filter((r) => r.data.startsWith(month) && `${r.sprzedawca} ${r.opis} ${r.kategoria}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.data.localeCompare(a.data));
  const backup = async () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await exportAll())], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = `notatnik-kopia-${ymd(new Date())}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (<>
    <Card title="Wpływy (zielone) i wydatki (czerwone)">
      {months.map((x) => (
        <button key={x.m} className="block w-full text-left mb-2" onClick={() => setMonth(x.m)}>
          <span className={`text-xs ${x.m === month ? "font-black" : "text-[#8a8a8a]"}`}>{x.m} · {zl(x.in)} / {zl(x.out)}</span>
          <Bar value={x.in} max={max} color="bg-green-600" /><Bar value={x.out} max={max} color="bg-red-600" />
        </button>))}
    </Card>
    <Card title={`Na co poszło w ${month}`}>
      {top.map(([c, v]) => (<div key={c} className="mb-2"><p className="text-sm">{c}: <b>{zl(v)}</b></p><Bar value={v} max={top[0][1]} color="bg-red-600" /></div>))}
      {!top.length && <p className="text-[#8a8a8a]">Brak wydatków.</p>}
    </Card>
    <Card title="Transakcje">
      <div className="flex gap-2 mb-2">
        <input className={input} type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        <input className={input} placeholder="Szukaj" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {list.map((r: any) => (
        <div key={(r.manual ? "m" : "b") + r.id} className="flex gap-2 py-1 border-b border-[#2a2a2a] text-sm">
          <span className="text-[#8a8a8a]">{r.data.slice(5)}</span>
          <span className="flex-1">{r.sprzedawca || r.opis} <span className="text-[#8a8a8a]">· {r.kategoria}</span></span>
          <b className={r.kierunek === "przychód" ? "text-green-500" : ""}>{r.kierunek === "wydatek" ? "−" : "+"}{zl(r.kwota)}</b>
          {r.manual && <button className="text-red-500" onClick={() => window.confirm("Usunąć wpis?") && remove("transactions", r.id)}>✕</button>}
        </div>))}
    </Card>
    <button className={btn} onClick={backup}>Pobierz kopię danych (JSON)</button>
  </>);
}

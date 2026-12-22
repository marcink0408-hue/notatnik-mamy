// Zestawienie transakcji bankowych: import CSV, segregacja, zapis do wspólnej bazy.
import { useState } from "react";
import { useStore } from "@/lib/store";
import { dbService } from "@/lib/db";
import { ALL_CATEGORIES } from "@/lib/categories2";
import { classify, COLUMNS, Op, parseCsv, ruleKey, Row, Rules, toRows } from "@/lib/bank";

const OPS: Op[] = ["wydatek", "przychód", "przelew", "oszczędności"];
const field = "px-2 py-1 rounded-lg border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] text-xs";
type Line = Row & { kierunek: Op; kategoria: string; klucz: string; zapis: boolean; uwaga: string; zmienione?: boolean };

export default function BankStatement() {
  const { data, add } = useStore();
  const [table, setTable] = useState<string[][]>([]);
  const [start, setStart] = useState(0);
  const [cols, setCols] = useState<Record<string, number>>({});
  const [lines, setLines] = useState<Line[]>([]);
  const [rules, setRules] = useState<Rules>({});
  const [busy, setBusy] = useState("");
  const transactions: any[] = data.transactions || [];

  const build = (t: string[][], s: number, c: Record<string, number>, known: Rules) => {
    const used: Record<string, number> = {};
    const saved: Record<string, number> = {};
    transactions.forEach((x) => { if (x.klucz) saved[x.klucz] = (saved[x.klucz] || 0) + 1; });
    const matched = new Set<string>();
    setLines(toRows(t, s, c).map((r) => {
      const klucz = `${r.data}|${r.kwota}|${ruleKey(r)}`;
      used[klucz] = (used[klucz] || 0) + 1;
      const again = used[klucz] <= (saved[klucz] || 0);
      const doc = r.kwota < 0 && transactions.find((x) => x.documentId && !matched.has(x.id) && Math.abs(x.kwota + r.kwota) < 0.005
        && Math.abs(Date.parse(x.data) - Date.parse(r.data)) <= 14 * 864e5);
      if (doc) matched.add(doc.id);
      return { ...r, ...classify(r, known), klucz, zapis: !again && !doc, uwaga: again ? "już zapisane" : doc ? "jest z dokumentu" : "" };
    }));
  };

  const open = async (file?: File) => {
    if (!file) return;
    const buffer = await file.arrayBuffer();
    let text: string;
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(buffer); }
    catch { text = new TextDecoder("windows-1250").decode(buffer); }
    const t = parseCsv(text);
    const s = Math.max(0, t.findIndex((r) => r.some((x) => /data/i.test(x)) && r.some((x) => /kwota|obci|uzna/i.test(x))));
    const c = Object.fromEntries(COLUMNS.map((col) => [col.key, t[s]?.findIndex((h) => col.re.test(h.trim())) ?? -1]));
    const known = (((await dbService.getOnce("ocrStoreTemplates", "bank")) as any)?.reguly || {}) as Rules;
    setTable(t); setStart(s); setCols(c); setRules(known); build(t, s, c, known);
  };

  const change = (i: number, patch: Partial<Line>) => setLines((list) => {
    const source = list[i];
    return list.map((l, n) => (n === i || ruleKey(l) === ruleKey(source) ? { ...l, ...patch, zmienione: true } : l));
  });

  const save = async () => {
    const chosen = lines.filter((l) => l.zapis);
    for (let i = 0; i < chosen.length; i++) {
      const l = chosen[i];
      setBusy(`${i + 1}/${chosen.length}`);
      await add("transactions", {
        data: l.data, kwota: Math.abs(l.kwota), kierunek: l.kierunek, kategoria: l.kategoria, sprzedawca: l.kontrahent, opis: l["tytuł"],
        status: "potwierdzony", kanal: /internet|blik|\.com|allegro/i.test(l["tytuł"] + l.kontrahent) ? "internet" : "stacjonarny", klucz: l.klucz, "źródło": "bank",
      } as any);
    }
    const reguly = { ...rules };
    lines.filter((l) => l.zmienione).forEach((l) => { reguly[ruleKey(l)] = { kierunek: l.kierunek, kategoria: l.kategoria }; });
    await dbService.set("ocrStoreTemplates", "bank", { reguly } as any);
    setRules(reguly); setBusy(""); setLines([]); setTable([]);
  };

  const summary: Record<string, number> = {};
  transactions.forEach((t) => {
    const k = `${String(t.data).slice(0, 7)} · ${t.kierunek} · ${t.kategoria}`;
    summary[k] = (summary[k] || 0) + Number(t.kwota);
  });

  return (
    <div className="p-4 space-y-4 text-[#eaeaea]">
      <h2 className="font-black text-2xl">Wyciąg bankowy</h2>
      <input type="file" accept=".csv,.txt" onChange={(e) => open(e.target.files?.[0])} />
      {table.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {COLUMNS.map((col) => (
            <label key={col.key} className="text-xs">{col.label}
              <select className={`${field} block`} value={cols[col.key]} onChange={(e) => { const c = { ...cols, [col.key]: Number(e.target.value) }; setCols(c); build(table, start, c, rules); }}>
                <option value={-1}>–</option>
                {table[start].map((h, i) => <option key={i} value={i}>{h || `kolumna ${i + 1}`}</option>)}
              </select>
            </label>
          ))}
        </div>
      )}
      {lines.map((l, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2 border-b border-[#2a2a2a] pb-2 text-xs">
          <input type="checkbox" checked={l.zapis} onChange={(e) => setLines(lines.map((x, n) => (n === i ? { ...x, zapis: e.target.checked } : x)))} />
          <span>{l.data}</span>
          <span className="flex-1 min-w-[180px]">{l.kontrahent} — {l["tytuł"]} {l.uwaga && <b>({l.uwaga})</b>}</span>
          <b>{l.kwota.toFixed(2)} zł</b>
          <select className={field} value={l.kierunek} onChange={(e) => change(i, { kierunek: e.target.value as Op })}>{OPS.map((o) => <option key={o}>{o}</option>)}</select>
          <select className={field} value={l.kategoria} onChange={(e) => change(i, { kategoria: e.target.value })}>{ALL_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        </div>
      ))}
      {lines.length > 0 && <button disabled={!!busy} onClick={save} className="w-full py-3 rounded-xl bg-[#e61e1e] font-bold">{busy ? `Zapisuję ${busy}` : `Zapisz zaznaczone (${lines.filter((l) => l.zapis).length})`}</button>}
      <h3 className="font-bold">Zestawienie miesięczne</h3>
      {Object.entries(summary).sort().reverse().map(([k, v]) => <div key={k} className="flex justify-between text-xs"><span>{k}</span><span>{v.toFixed(2)} zł</span></div>)}
    </div>
  );
}

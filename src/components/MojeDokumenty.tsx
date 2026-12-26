import { useStore } from "@/lib/store";
import { Card } from "@/components/ui/Card";
import { findPossibleDuplicates } from "@/lib/bankAggregates";
import { formatPLN } from "@/utils/format";
import { todayYMD } from "@/utils/date";

const btn = "px-2 py-1 rounded border border-[#2a2a2a] text-xs font-bold";

export default function MojeDokumenty() {
  const { data, bankTransactions, update, remove, exportAll } = useStore();
  const documents: any[] = data.documents || [];
  const duplicates = findPossibleDuplicates(data.transactions || [], bankTransactions, documents);
  const ask = (name: string) => window.confirm(`Usunąć: ${name}?`);
  const pay = (o: any, numer: number) => update("obligations", o.id, {
    harmonogram: o.harmonogram.map((i: any) => (i.numer === numer ? { ...i, status: "zapłacona" } : i)),
    ["pozostałeRat"]: o.harmonogram.filter((i: any) => i.numer !== numer && i.status !== "zapłacona").length,
  } as any);
  const removeDocument = async (d: any) => {
    if (!ask(d.sprzedawca || d.nazwaPliku)) return;
    for (const t of data.transactions.filter((x: any) => x.documentId === d.id)) await remove("transactions", t.id);
    for (const i of (data.receiptItems || []).filter((x: any) => x.documentId === d.id)) await remove("receiptItems", i.id);
    for (const w of (data.warranties || []).filter((x: any) => x.documentId === d.id)) await remove("warranties", w.id);
    for (const o of data.obligations.filter((x: any) => x.documentId === d.id)) await remove("obligations", o.id);
    await remove("documents", d.id);
  };
  const backup = async () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await exportAll())], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = `notatnik-kopia-${todayYMD()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const row = "flex flex-wrap items-center gap-2 py-1 border-b border-[#2a2a2a] text-sm";

  return (<>
    {duplicates.length > 0 && (
      <Card header="Możliwe duplikaty (teraz liczone dwa razy)">
        <div className="p-4">{duplicates.map(({ manual, bank }) => (
          <div key={manual.id} className={row}>
            <span className="flex-1">{manual.sprzedawca} {formatPLN(manual.kwota)} ({manual.data}) ↔ bank: {bank.sprzedawca} ({bank.data})</span>
            <button className={btn} onClick={() => update("transactions", manual.id, { powiazanyBankId: bank.id } as any)}>Ta sama operacja</button>
            <button className={btn} onClick={() => update("transactions", manual.id, { nieDuplikat: true } as any)}>Osobne</button>
          </div>))}
        </div>
      </Card>
    )}
    <Card header="Raty i niezapłacone rachunki">
      <div className="p-4">{data.obligations.map((o: any) => {
        const next = (o.harmonogram || []).find((i: any) => i.status !== "zapłacona");
        return (
          <div key={o.id} className={row}>
            <span className="flex-1">{o.nazwa}: {next ? `${formatPLN(next.kwota)}, termin ${next.data}` : "opłacone"}</span>
            {next && <button className={btn} onClick={() => pay(o, next.numer)}>Zapłacone</button>}
            <button className={btn} onClick={() => ask(o.nazwa) && remove("obligations", o.id)}>Usuń</button>
          </div>);
      })}
      {data.templates.map((t: any) => (
        <div key={t.id} className={row}>
          <span className="flex-1">{t.nazwa}: {formatPLN(t.kwota)} co {t.okres}, dzień {t["dzieńPłatności"]}</span>
          <button className={btn} onClick={() => ask(t.nazwa) && remove("templates", t.id)}>Usuń</button>
        </div>))}
      </div>
    </Card>
    <Card header={`Moje dokumenty (${documents.length})`}>
      <div className="p-4 max-h-96 overflow-y-auto">
        {[...documents].reverse().map((d: any) => (
          <div key={d.id} className={row}>
            <span className="flex-1">{d.polaRozpoznane?.date || "bez daty"} · {d.sprzedawca || d.nazwaPliku} · {d.typ} · {formatPLN(Number(d.polaRozpoznane?.total) || 0)}</span>
            <button className={btn} onClick={() => removeDocument(d)}>Usuń</button>
          </div>))}
      </div>
    </Card>
    <button className={btn} onClick={backup}>Pobierz kopię danych (JSON)</button>
  </>);
}

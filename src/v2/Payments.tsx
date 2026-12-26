import { useStore } from "@/lib/store";
import { Card, ItemRow, btn } from "./ui";
import { forecast, zl } from "./logic";

export default function Payments({ f }: { f: ReturnType<typeof forecast> }) {
  const { data, update, remove } = useStore();
  const editAmount = async (t: any) => {
    const v = window.prompt("Nowa kwota", String(t.kwota));
    if (v !== null && +v.replace(",", ".") >= 0) await update("templates", t.id, { kwota: +v.replace(",", ".") } as any);
  };
  return (<>
    <Card title={`Płatności ${f.month}`}>
      {f.items.length ? f.items.map((i) => <ItemRow key={i.key} item={i} />) : <p className="text-[#8a8a8a]">Brak pozycji. Dodaj je w zakładce Dodaj.</p>}
      <p className="mt-3">Do zapłaty razem: <b>{zl(f.unpaid)}</b></p>
    </Card>
    <Card title="Zapisane rachunki, umowy i kredyty">
      {data.templates.map((t: any) => (
        <div key={t.id} className="flex items-center gap-2 py-1">
          <span className="flex-1">{t.nazwa} · {zl(+t.kwota || 0)} · {t.okres}{t.aktywny ? "" : " · nieśledzone"}</span>
          <button className={btn} onClick={() => editAmount(t)}>Kwota</button>
          <button className={btn} onClick={() => window.confirm("Usunąć?") && remove("templates", t.id)}>Usuń</button>
        </div>
      ))}
      {data.obligations.map((o: any) => (
        <div key={o.id} className="flex items-center gap-2 py-1">
          <span className="flex-1">{o.nazwa} · rata {zl(+o.kwotaRaty || 0)} · zostało {(o.harmonogram || []).filter((i: any) => i.status !== "zapłacona").length} rat</span>
          <button className={btn} onClick={() => window.confirm("Usunąć kredyt?") && remove("obligations", o.id)}>Usuń</button>
        </div>
      ))}
    </Card>
  </>);
}

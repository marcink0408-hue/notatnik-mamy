import { useState } from "react";
import { useStore } from "@/lib/store";
import { Card, input, primary } from "./ui";
import { Draft, parseText, installments, vendorFrom, ymd } from "./logic";

type Row = Draft & { vendor: string };
export default function Add() {
  const { add } = useStore();
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const patch = (i: number, p: Partial<Row>) => setRows(rows.map((r, n) => (n === i ? { ...r, ...p } : r)));
  const read = () => { setRows(parseText(text, ymd(new Date())).map((d) => ({ ...d, vendor: vendorFrom(d.name) }))); setInfo(""); };
  const save = async () => {
    if (rows.some((r) => !(r.amount > 0) || !r.date)) { setInfo("Uzupełnij kwotę i datę w każdej pozycji."); return; }
    setBusy(true);
    let done = 0;
    try {
      for (const r of rows) {
        if (r.type === "gotówka") {
          await add("transactions", { data: r.date, kwota: r.amount, kierunek: "wydatek", kategoria: "Gotówka", sprzedawca: r.name, kanal: "stacjonarny", status: "potwierdzony" } as any);
        } else if (r.type === "kredyt") {
          await add("obligations", { nazwa: r.name, sprzedawca: r.vendor, typ: "kredyt", kwotaRaty: r.amount, liczbaRat: r.count, ["pozostałeRat"]: r.count,
            saldo: r.amount * r.count, ["dataKońca"]: installments(r)[r.count - 1]?.data, harmonogram: installments(r) } as any);
        } else {
          await add("templates", { nazwa: r.name, sprzedawca: r.vendor, kwota: r.amount, okres: r.type === "stała" ? "miesiąc" : "raz",
            termin: r.date, ["dzieńPłatności"]: +r.date.slice(8), aktywny: true } as any);
        }
        done++;
      }
      setRows([]); setText(""); setInfo(`Zapisano: ${done}.`);
    } catch {
      setRows(rows.slice(done)); setInfo(`Zapisano ${done}, pozostałe nie. Spróbuj ponownie.`);
    } finally { setBusy(false); }
  };
  return (<>
    <Card title="Wklej tekst">
      <textarea className={`${input} h-40`} value={text} onChange={(e) => setText(e.target.value)}
        placeholder={"Tauron faktura\nDo zapłaty: 234,56 zł\nTermin płatności: 15.01.2027\n\nOrange abonament 65,00 zł do 15 każdego miesiąca\n\nKredyt ING rata 850,00 zł, 24 rat, pierwsza 10.01.2027"} />
      <p className="text-xs text-[#8a8a8a] my-2">Pozycje oddzielaj pustą linią. Przed zapisem sprawdź pola.</p>
      <button className={primary} disabled={!text.trim()} onClick={read}>Rozpoznaj</button>
      {info && <p className="mt-2 font-bold">{info}</p>}
    </Card>
    {rows.map((r, i) => (
      <Card key={i}>
        <div className="grid grid-cols-2 gap-2">
          <label>Rodzaj<select className={input} value={r.type} onChange={(e) => patch(i, { type: e.target.value as Draft["type"], count: e.target.value === "kredyt" ? r.count || 12 : 0 })}>
            <option value="faktura">faktura (jednorazowa)</option><option value="stała">opłata co miesiąc</option>
            <option value="kredyt">kredyt / raty</option><option value="gotówka">wydatek gotówką</option></select></label>
          <label>Nazwa<input className={input} value={r.name} onChange={(e) => patch(i, { name: e.target.value })} /></label>
          <label>Kwota<input className={input} type="number" step="0.01" value={r.amount || ""} onChange={(e) => patch(i, { amount: +e.target.value })} /></label>
          <label>{r.type === "gotówka" ? "Data" : "Termin (pierwszy)"}<input className={input} type="date" value={r.date} onChange={(e) => patch(i, { date: e.target.value })} /></label>
          {r.type !== "gotówka" && <label>Nazwa odbiorcy w banku<input className={input} value={r.vendor} onChange={(e) => patch(i, { vendor: e.target.value })} /></label>}
          {r.type === "kredyt" && <label>Liczba rat<input className={input} type="number" min="1" value={r.count} onChange={(e) => patch(i, { count: Math.max(1, +e.target.value) })} /></label>}
        </div>
      </Card>
    ))}
    {rows.length > 0 && <button className={primary} disabled={busy} onClick={save}>Zapisz ({rows.length})</button>}
  </>);
}

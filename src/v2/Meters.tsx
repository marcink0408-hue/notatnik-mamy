import { useState } from "react";
import { useStore } from "@/lib/store";
import { Card, input, primary, btn } from "./ui";
import { MEDIA, mediaForecast, zl } from "./logic";

type Kind = keyof typeof MEDIA;
const LABEL: Record<string, string> = {
  start: "Początek okresu", odczyt: "Data odczytu", koniec: "Koniec okresu", p1: "Licznik na początku (strefa 1)", c1: "Licznik teraz (strefa 1)",
  p2: "Początek strefa 2", c2: "Teraz strefa 2", p3: "Początek strefa 3", c3: "Teraz strefa 3", s1: "Sprzedaż zł/kWh strefa 1", s2: "Sprzedaż strefa 2",
  s3: "Sprzedaż strefa 3", d1: "Dystrybucja strefa 1", d2: "Dystrybucja strefa 2", d3: "Dystrybucja strefa 3", stale: "Opłaty stałe netto",
  vat: "VAT %", wsp: "Współczynnik kWh/m³", paliwo: "Paliwo zł/kWh", dystr: "Dystrybucja zł/kWh", zaliczka: "Zaliczka m³", cena: "Cena zł/m³",
};

export default function Meters() {
  const { data, add, update } = useStore();
  const [kind, setKind] = useState<Kind>("prad");
  const saved: any = data.templates.find((t: any) => t.licznik === kind);
  const [edit, setEdit] = useState<Record<string, any>>({});
  const values: Record<string, any> = { ...MEDIA[kind].fields, termin: "", odbiorca: "", ...(saved?.pola || {}), ...edit };
  const r = mediaForecast(kind, values);
  const amount = Math.max(0, Math.round(r.cost * 100) / 100);
  const set = (k: string, v: string) => setEdit({ ...edit, [k]: v });
  const save = async () => {
    const record: any = { nazwa: `${MEDIA[kind].label} (prognoza)`, licznik: kind, pola: values, kwota: amount, okres: "raz",
      sprzedawca: values.odbiorca, termin: values.termin, ["dzieńPłatności"]: +values.termin.slice(8), ["opłacone"]: {}, aktywny: true };
    if (saved) await update("templates", saved.id, record); else await add("templates", record);
    setEdit({});
  };
  return (<>
    <div className="flex gap-2">{(Object.keys(MEDIA) as Kind[]).map((k) => (
      <button key={k} className={k === kind ? primary : btn} onClick={() => { setKind(k); setEdit({}); }}>{MEDIA[k].label}</button>))}</div>
    <Card>
      <p className="text-2xl font-black">{kind === "woda" ? (r.cost > 0 ? `Dopłata ok. ${zl(r.cost)}` : `Nadpłata ok. ${zl(-r.cost)}`) : `Rachunek ok. ${zl(r.cost)}`}</p>
      <p className="text-[#8a8a8a] text-sm">Prognozowane zużycie: {r.units.toFixed(1)} {r.unit}</p>
    </Card>
    <Card title="Odczyty i ceny">
      <div className="grid grid-cols-2 gap-2 text-sm">
        {Object.keys(MEDIA[kind].fields).map((k) => (
          <label key={k}>{LABEL[k]}<input className={input} type={["start", "odczyt", "koniec"].includes(k) ? "date" : "text"} value={values[k]} onChange={(e) => set(k, e.target.value)} /></label>))}
        <label>Termin płatności rachunku<input className={input} type="date" value={values.termin} onChange={(e) => set("termin", e.target.value)} /></label>
        <label>Nazwa odbiorcy w banku<input className={input} value={values.odbiorca} onChange={(e) => set("odbiorca", e.target.value)} /></label>
      </div>
      <button className={`${primary} mt-3`} disabled={!values.termin} onClick={save}>Zapisz do płatności</button>
    </Card>
  </>);
}

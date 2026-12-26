import { useState } from "react";
import { useStore } from "@/lib/store";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { persistDocument } from "@/lib/persistDocument";
import { toLocalYMD, todayYMD } from "@/utils/date";

const TYPES = ["Faktura/rachunek", "Paragon sklepowy", "Pasek wypłaty", "Rachunek co miesiąc", "Kredyt/raty", "Gwarancja"];
const field = "w-full bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg px-3 py-2";

export default function ReczneDodawanie() {
  const { data, add } = useStore();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState("");
  const empty = { type: TYPES[0], name: "", amount: "", date: todayYMD(), due: todayYMD(), paid: "konto", count: "12", months: "24" };
  const [f, setF] = useState(empty);
  const set = (k: string, v: string) => setF({ ...f, [k]: v });
  const isDoc = ["Faktura/rachunek", "Paragon sklepowy", "Pasek wypłaty"].includes(f.type);
  const schedule = (count: number, amount: number) => Array.from({ length: count }, (_, i) => {
    const [y, m, d] = f.due.split("-").map(Number);
    const last = new Date(y, m + i, 0).getDate();
    return { numer: i + 1, kwota: amount, data: toLocalYMD(new Date(y, m - 1 + i, Math.min(d, last))), status: "oczekuje" };
  });

  const save = async () => {
    const amount = Math.round(Number(f.amount.replace(/\s/g, "").replace(",", ".")) * 100) / 100;
    if (!f.name.trim() || !(amount > 0)) return setInfo("Podaj nazwę i kwotę większą od zera.");
    setBusy(true);
    try {
      const doc: any = {
        typ: f.type === "Gwarancja" ? "Gwarancja/dowód zakupu" : f.type, sprzedawca: f.name.trim(), nazwaPliku: "wpis ręczny",
        kategoria: f.type === "Pasek wypłaty" ? "Wypłata" : "Inne", rok: Number(f.date.slice(0, 4)), miesiąc: Number(f.date.slice(5, 7)),
        polaRozpoznane: { date: f.date, total: amount }, status: "potwierdzony",
      };
      if (f.type === "Rachunek co miesiąc") {
        await add("templates", { nazwa: doc.sprzedawca, sprzedawca: doc.sprzedawca, kwota: amount, okres: "miesiąc", ["dzieńPłatności"]: Number(f.due.slice(8)), aktywny: true } as any);
      } else if (f.type === "Kredyt/raty") {
        const count = Math.min(600, Math.max(1, Number(f.count) || 1));
        const h = schedule(count, amount);
        await add("obligations", { nazwa: doc.sprzedawca, typ: "kredyt", kwotaRaty: amount, liczbaRat: count, ["pozostałeRat"]: count, saldo: count * amount, ["dataKońca"]: h[count - 1].data, harmonogram: h } as any);
      } else if (f.type === "Gwarancja") {
        const documentId = await add("documents", doc);
        const [y, m, d] = f.date.split("-").map(Number);
        const months = Number(f.months) || 24;
        await add("warranties", { produkt: doc.sprzedawca, sklep: doc.sprzedawca, dataZakupu: f.date, ["okresMiesięcy"]: months, ["dataWygaśnięcia"]: toLocalYMD(new Date(y, m - 1 + months, d)), documentId } as any);
      } else if (f.paid === "gotówka" || (f.type === "Pasek wypłaty" && f.paid !== "konto")) {
        await persistDocument(doc, f.type, data, add);
      } else {
        // Płatność z konta pojawi się w wyciągu, więc nie tworzymy drugiej transakcji.
        const documentId = await add("documents", doc);
        if (f.paid === "nie") await add("obligations", { nazwa: doc.sprzedawca, typ: "rachunek", kwotaRaty: amount, liczbaRat: 1, ["pozostałeRat"]: 1, saldo: amount, ["dataKońca"]: f.due, harmonogram: schedule(1, amount), documentId } as any);
      }
      setF(empty); setInfo("Zapisano.");
    } catch (e: any) {
      setInfo("Błąd zapisu: " + (e?.message || "nieznany błąd"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <div className="p-4 space-y-3">
        <Button variant="primary" onClick={() => { setOpen(!open); setInfo(""); }}>{open ? "Zamknij formularz" : "Dodaj ręcznie"}</Button>
        {open && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <label>Rodzaj<select className={field} value={f.type} onChange={(e) => set("type", e.target.value)}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
            <label>Nazwa (sklep, firma, bank)<input className={field} value={f.name} onChange={(e) => set("name", e.target.value)} /></label>
            <label>{f.type === "Kredyt/raty" ? "Kwota raty" : "Kwota"}<input className={field} inputMode="decimal" value={f.amount} onChange={(e) => set("amount", e.target.value)} /></label>
            {(isDoc || f.type === "Gwarancja") && <label>Data dokumentu<input type="date" className={field} value={f.date} onChange={(e) => e.target.value && set("date", e.target.value)} /></label>}
            {isDoc && <label>Płatność<select className={field} value={f.paid} onChange={(e) => set("paid", e.target.value)}>
              <option value="konto">z konta (jest lub będzie w wyciągu)</option>
              <option value="gotówka">gotówką (dolicz do sum)</option>
              {f.type === "Faktura/rachunek" && <option value="nie">jeszcze niezapłacona</option>}
            </select></label>}
            {(f.type === "Kredyt/raty" || f.type === "Rachunek co miesiąc" || (isDoc && f.paid === "nie")) && <label>{f.type === "Kredyt/raty" ? "Data pierwszej raty" : "Termin płatności"}<input type="date" className={field} value={f.due} onChange={(e) => e.target.value && set("due", e.target.value)} /></label>}
            {f.type === "Kredyt/raty" && <label>Liczba rat<input type="number" className={field} value={f.count} onChange={(e) => set("count", e.target.value)} /></label>}
            {f.type === "Gwarancja" && <label>Miesiące gwarancji<input type="number" className={field} value={f.months} onChange={(e) => set("months", e.target.value)} /></label>}
            <div><Button variant="primary" onClick={save} disabled={busy}>Zapisz</Button></div>
          </div>
        )}
        {info && <p className="font-bold text-sm">{info}</p>}
      </div>
    </Card>
  );
}

// Jeden zapis dokumentu zasila wszystkie zakładki.
const WITH_MONEY = ["Paragon sklepowy", "Faktura/rachunek", "Pasek wypłaty", "Zakup internetowy", "Gwarancja/dowód zakupu"];

export async function persistDocument(entry: any, type: string, data: any, add: any): Promise<boolean> {
  const f = entry.polaRozpoznane;
  const amount = Number(f.total) || 0;
  const twin = (data.documents || []).some((d: any) => d.typ === type && d.sprzedawca === entry.sprzedawca
    && d.polaRozpoznane?.date === f.date && Number(d.polaRozpoznane?.total) === amount);
  if (twin && !window.confirm("Taki dokument już jest zapisany. Zapisać drugi raz?")) return false;
  const documentId = await add("documents", entry);
  if (!documentId) throw new Error("Nie udało się zapisać dokumentu");

  if (WITH_MONEY.includes(type) && amount && f.date) {
    const bank = (data.transactions || []).find((t: any) => t["źródło"] === "bank" && t.kierunek !== "przelew"
      && Math.abs(t.kwota - amount) < 0.005 && Math.abs(Date.parse(t.data) - Date.parse(f.date)) <= 14 * 864e5);
    const transactionId = bank?.id ?? await add("transactions", {
      data: f.date, kwota: amount, kierunek: type === "Pasek wypłaty" ? "przychód" : "wydatek",
      kategoria: entry.kategoria, sprzedawca: entry.sprzedawca, status: entry.status, documentId,
      kanal: type === "Zakup internetowy" ? "internet" : "stacjonarny", opis: f.numerFaktury || f.numerDokumentu || "",
    });
    for (const it of f.items || []) {
      const qty = Number(it.ilość) || 1;
      await add("receiptItems", { nazwa: it.nazwa, ilość: qty, cena: Number(it.wartość) / qty, kategoria: it.kategoria, transactionId, documentId });
    }
  }
  const num = (v: any) => Number(String(v || "").replace(/\s/g, "").replace(",", ".")) || 0;
  if (type === "Kredyt/harmonogram rat" || (type === "Umowa" && f.dataZakończenia)) {
    const loan = type !== "Umowa";
    const count = loan ? num(f.pozostałeRat) || num(f.liczbaRat) : 0;
    const start = new Date(f.date || Date.now());
    const harmonogram = Array.from({ length: Math.min(count, 600) }, (_, i) => {
      const day = new Date(start.getFullYear(), start.getMonth() + i, Math.min(start.getDate(), 28), 12);
      return { numer: i + 1, kwota: num(f.kwotaRaty), data: day.toISOString().slice(0, 10), status: "oczekuje" };
    });
    await add("obligations", {
      nazwa: entry.sprzedawca, typ: loan ? "kredyt" : "umowa", kwotaRaty: num(f.kwotaRaty), liczbaRat: num(f.liczbaRat),
      pozostałeRat: count, saldo: num(f.saldo) || count * num(f.kwotaRaty),
      dataKońca: f.dataZakończenia || harmonogram[harmonogram.length - 1]?.data || "", harmonogram, documentId,
    });
  }
  if (type === "Gwarancja/dowód zakupu" && f.dataKońca) {
    await add("warranties", { produkt: f.produkt, sklep: entry.sprzedawca, dataZakupu: f.dataZakupu, okresMiesięcy: Number(f.okresMiesięcy) || 0, dataWygaśnięcia: f.dataKońca, documentId });
  }
  return true;
}

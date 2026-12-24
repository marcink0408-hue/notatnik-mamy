// Notatnik Mamy – Rachunki (pages/Bills.tsx).
// Widok czyta i edytuje wyłącznie przez wspólny magazyn (useStore / @/lib/store).
// Rachunki to RecurringTemplate z kolekcji templates.

import { useState, useCallback, useMemo } from "react";
import { useStore } from "@/lib/store";
import { formatPLN, formatDatePL } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { DeleteConfirm } from "@/components/ui/DeleteConfirm";
import { ChangeLogView } from "@/components/ui/ChangeLogView";
import { Plus, Receipt, Clock, CreditCard, Banknote } from "lucide-react";
import type { RecurringTemplate } from "@/lib/types";
import { isRealExpense } from "@/lib/bankAggregates";

const TYPES = ["Prąd", "Gaz", "Woda", "Ogrzewanie", "Internet", "Telefon", "Inne"];

// Kategorie ZESTAWIENIA traktowane jako cykliczne rachunki (rozpoznawane z banku).
const BILL_CATEGORIES = new Set([
  "Media / Abonament",
  "Czynsz / Gmina",
  "Opłaty / Prawo",
  "Rachunki i media",
  "Rachunki",
]);

export default function Bills() {
  const { data, bankTransactions, add, update, remove } = useStore();
  const templates = data.templates || [];
  const transactions = data.transactions || [];
  const bankTx = bankTransactions || [];

  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    typ: "Prąd",
    sprzedawca: "",
    kwota: 0,
    okres: "miesiąc" as const,
    dzieńPłatności: 1,
    kategoria: "Rachunki i media",
    opis: "",
    kanał: "stacjonarny" as const,
  });
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteName, setDeleteName] = useState("");
  const [logId, setLogId] = useState<string | null>(null);
  const [logTyp, setLogTyp] = useState("");

  const bills = templates.filter((t) => t.kategoria === "Rachunki i media" || t.kategoria === "Rachunki");

  const filtered = useMemo(() => {
    return bills.filter((m) =>
      m.nazwa?.toLowerCase().includes(search.toLowerCase()) ||
      (m.opis || "").toLowerCase().includes(search.toLowerCase()) ||
      (m.sprzedawca || "").toLowerCase().includes(search.toLowerCase())
    );
  }, [bills, search]);

  const total = bills.reduce((acc, b) => acc + b.kwota, 0);

  const isPaidThisMonth = (template: RecurringTemplate): boolean => {
    const now = new Date();
    const monthKey = now.toISOString().slice(0, 7);
    return transactions.some(
      (t) =>
        t.templateId === template.id &&
        t.status === "potwierdzony" &&
        t.data.slice(0, 7) === monthKey
    );
  };

  // ---------- Rachunki rozpoznawane automatycznie z wyciągu bankowego ----------
  // Grupuje wydatki bankowe po kontrahencie/kategorii i wykrywa powtarzalność
  // (liczbę różnych miesięcy). Nie wymyśla terminów płatności.
  const bankBills = useMemo(() => {
    const byCon = new Map<string, {
      nazwa: string;
      sprzedawca: string;
      kategoria: string;
      kwota: number;
      count: number;
      months: Set<string>;
      dates: string[];
      lastDate: string;
      bank: string;
    }>();
    bankTx.forEach((t) => {
      if (!isRealExpense(t)) return;
      const kat = t.kategoria || "";
      if (!BILL_CATEGORIES.has(kat)) return;
      const key = (t.sprzedawca || t.contractorCanon || t.contractorRaw || "Nieznany").trim();
      const nazwa = t.opis || t.originalTitle || key;
      if (!byCon.has(key)) {
        byCon.set(key, { nazwa, sprzedawca: key, kategoria: kat, kwota: Math.abs(t.kwota || 0), count: 0, months: new Set(), dates: [], lastDate: t.data, bank: t.bank || "" });
      }
      const cur = byCon.get(key)!;
      cur.count += 1;
      cur.kwota = Math.abs(t.kwota || 0);
      if (t.data) cur.months.add(t.data.slice(0, 7));
      cur.dates.push(t.data);
      if (t.data > cur.lastDate) cur.lastDate = t.data;
    });
    return Array.from(byCon.values()).map((b) => ({
      ...b,
      // Częstotliwość: miesięczna jeśli obecny w co najmniej 2 różnych miesiącach.
      częstotliwość: b.months.size >= 2 ? "miesięczna" : b.months.size === 1 ? "jednorazowa" : "nieznana",
      // Kwota typowa = ostatnio odnotowana kwota.
    }));
  }, [bankTx]);

  const bankBillsTotal = bankBills.reduce((a, b) => a + b.kwota, 0);

  const handleSave = useCallback(async () => {
    const missing: string[] = [];
    if (!form.kwota) missing.push("kwotę");
    if (missing.length) return alert("Uzupełnij wymagane pola: " + missing.join(", ") + ".");

    const entry: Partial<RecurringTemplate> = {
      nazwa: form.typ,
      kwota: form.kwota,
      okres: form.okres,
      dzieńPłatności: form.dzieńPłatności,
      kategoria: form.kategoria,
      sprzedawca: form.sprzedawca || form.typ,
      aktywny: true,
    };

    if (editingId) {
      await update("templates", editingId, entry);
    } else {
      await add("templates", entry as any);
    }
    setOpen(false);
  }, [form, editingId, add, update]);

  const handleEdit = (m: RecurringTemplate) => {
    setForm({
      typ: m.nazwa,
      sprzedawca: m.sprzedawca || "",
      kwota: m.kwota,
      okres: m.okres,
      dzieńPłatności: m.dzieńPłatności,
      kategoria: m.kategoria || "Rachunki i media",
      opis: "",
      kanał: "stacjonarny",
    });
    setEditingId(m.id);
    setOpen(true);
  };

  const handleDelete = (id: string, name: string) => {
    setDeleteId(id);
    setDeleteName(name);
    setOpen(false);
  };

  const handleDeleteConfirmed = async (option: "detach" | "cascade" | "cancel") => {
    if (!deleteId) return;
    if (option === "cancel") {
      setDeleteId(null);
      return;
    }
    await remove("templates", deleteId);
    setDeleteId(null);
    setDeleteName("");
  };

  const handleShowLog = (id: string) => {
    setLogId(id);
    setLogTyp("template");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Rachunki</h2>
          <p className="text-[#8a8a8a] text-sm">Prąd, gaz, woda, ogrzewanie, internet i więcej – szablony cykliczne</p>
        </div>
        <Button variant="primary" onClick={() => { setForm({ typ: "Prąd", sprzedawca: "", kwota: 0, okres: "miesiąc", dzieńPłatności: 1, kategoria: "Rachunki i media", opis: "", kanał: "stacjonarny" }); setEditingId(null); setOpen(true); }}>
          <Plus size={20} /> Dodaj rachunek
        </Button>
      </div>

      <div className="bg-[#141414] rounded-xl border border-[#2a2a2a] p-4 mb-4">
        <div className="text-right">
          <div className="font-bold text-2xl text-[#e61e1e]">{formatPLN(total)}</div>
          <div className="text-xs text-[#8a8a8a]">Łącznie rachunki ręczne (miesiąc)</div>
        </div>
      </div>

      {bankTx.length > 0 && (
        <div className="bg-[#141414] rounded-xl border border-[#38bdf8]/50 p-4 mb-4">
          <div className="text-right">
            <div className="font-bold text-2xl text-[#38bdf8]">{formatPLN(bankBillsTotal)}</div>
            <div className="text-xs text-[#8a8a8a]">Rachunki rozpoznane z banku (typowa kwota ostatnia)</div>
          </div>
        </div>
      )}

      <Card>
        <div className="p-4">
          <Input label="Szukaj rachunków" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Typ, dostawca lub opis…" className="mb-4" />
          {filtered.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#1e1e1e]">
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Typ</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Dostawca</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Okres</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Dzień płatności</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kwota</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Status</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Akcje</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((m) => {
                    const paid = isPaidThisMonth(m);
                    return (
                      <tr key={m.id} className="border-b border-[#2a2a2a]/50 hover:bg-[#1e1e1e]/50">
                        <td className="px-4 py-3 text-xs text-[#eaeaea] font-bold">{m.nazwa}</td>
                        <td className="px-4 py-3 text-xs text-[#eaeaea]">{m.sprzedawca || "-"}</td>
                        <td className="px-4 py-3 text-xs text-[#eaeaea]">{m.okres}</td>
                        <td className="px-4 py-3 text-xs text-[#eaeaea]">{m.dzieńPłatności}</td>
                        <td className="px-4 py-3 text-xs font-bold text-[#e61e1e]">{formatPLN(m.kwota)}</td>
                        <td className="px-4 py-3 text-xs">
                          <Badge variant={paid ? "default" : "expense"} className="text-[10px]">{paid ? "Opłacony" : "Nieopłacony"}</Badge>
                        </td>
                        <td className="px-4 py-3"><div className="flex gap-1"><Button variant="ghost" size="sm" onClick={(ev) => { ev.stopPropagation(); handleEdit(m); }}>Edytuj</Button><Button variant="danger" size="sm" onClick={(ev) => { ev.stopPropagation(); handleDelete(m.id, m.nazwa); }}>Usuń</Button><button onClick={(ev) => { ev.stopPropagation(); handleShowLog(m.id); }} className="text-[10px] text-[#8a8a8a] underline hover:text-white ml-2">Historia</button></div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={<Receipt size={32} strokeWidth={2} />} title="Brak rachunków" description="Dodaj pierwszy rachunek mediów." />
          )}
        </div>
      </Card>

      <Modal isOpen={open} onClose={() => setOpen(false)} title={editingId ? "Edytuj rachunek" : "Nowy rachunek mediów"}>
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <select value={form.typ} onChange={(e) => setForm({ ...form, typ: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              {TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <Input label="Dostawca" value={form.sprzedawca} onChange={(e) => setForm({ ...form, sprzedawca: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input label="Kwota (PLN)" type="number" value={form.kwota} onChange={(e) => setForm({ ...form, kwota: parseFloat(e.target.value) || 0 })} />
            <select value={form.okres} onChange={(e) => setForm({ ...form, okres: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              <option value="miesiąc">miesiąc</option>
              <option value="kwartał">kwartał</option>
              <option value="rok">rok</option>
            </select>
            <Input label="Dzień płatności" type="number" min="1" max="31" value={form.dzieńPłatności} onChange={(e) => setForm({ ...form, dzieńPłatności: parseInt(e.target.value) || 1 })} />
          </div>
          <select value={form.kategoria} onChange={(e) => setForm({ ...form, kategoria: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
            <option value="Rachunki i media">Rachunki i media</option>
            <option value="Inne">Inne</option>
          </select>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave}>{editingId ? "Zapisz zmiany" : "Zapisz rachunek"}</Button>
          </div>
        </div>
      </Modal>

      {bankTx.length > 0 && (
        <Card header="Rachunki rozpoznane z wyciągu bankowego (ZESTAWIENIA)" className="border-[#38bdf8]/50">
          <div className="p-4">
            <p className="text-[11px] text-[#8a8a8a] mb-4">
              Wykryte cykliczne opłaty (media, abonament, czynsz, opłaty) na podstawie kontrahenta i kategorii z ZESTAWIENIA.
              Częstotliwość wyliczana z liczby różnych miesięcy – nie wymyślono żadnych terminów płatności.
            </p>
            {bankBills.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#1e1e1e]">
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Dostawca / kontrahent</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kategoria</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Kwota (ostatnia)</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Liczba operacji</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Miesiące</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Częstotliwość</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Ostatnia data</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Źródło</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bankBills.map((b) => (
                      <tr key={b.sprzedawca + b.lastDate} className="border-b border-[#2a2a2a]/50 hover:bg-[#1e1e1e]/50">
                        <td className="px-4 py-2 text-xs text-[#eaeaea] font-bold">{b.nazwa}</td>
                        <td className="px-4 py-2 text-xs text-[#eaeaea]">{b.kategoria}</td>
                        <td className="px-4 py-2 text-xs font-bold text-right">{formatPLN(b.kwota)}</td>
                        <td className="px-4 py-2 text-xs text-[#eaeaea]">{b.count}</td>
                        <td className="px-4 py-2 text-xs text-[#eaeaea]">{b.months.size}</td>
                        <td className="px-4 py-2 text-xs">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${b.częstotliwość === "miesięczna" ? "text-[#22c55e]" : "text-[#8a8a8a]"}`}>
                            {b.częstotliwość}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-xs text-[#eaeaea]">{formatDatePL(b.lastDate)}</td>
                        <td className="px-4 py-2 text-xs text-[#8a8a8a] truncate max-w-[100px]">{b.bank}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState icon={<Banknote size={32} strokeWidth={2} />} title="Brak rozpoznanych rachunków" description="Nie wykryto cyklicznych opłat w danych bankowych ZESTAWIENIA." />
            )}
          </div>
        </Card>
      )}

      <DeleteConfirm
        isOpen={!!deleteId}
        onClose={() => { setDeleteId(null); setDeleteName(""); }}
        onDelete={handleDeleteConfirmed}
        recordName={deleteName}
        relatedCount={0}
        relatedTypes={[]}
      />

      <ChangeLogView isOpen={!!logId} onClose={() => setLogId(null)} rekordId={logId || ""} _typ={logTyp} />
    </div>
  );
}

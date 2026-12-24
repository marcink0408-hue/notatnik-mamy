// Notatnik Mamy – Wydatki (pages/Expenses.tsx).
// Widok czyta i edytuje wyłącznie przez wspólny magazyn (useStore / @/lib/store).
// Każdy wydatek to transakcja o kierunku "wydatek".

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
import { Plus, CreditCard } from "lucide-react";

const DEFAULT_CATEGORIES = ["Jedzenie", "Dom", "Transport", "Zdrowie", "Rozrywka", "Ubrania", "Rachunki", "Inne"];
const PERIODS = ["miesiąc", "kwartał", "rok"] as const;
const PAY_STATUS = ["opłacone", "nieopłacone"] as const;

export default function Expenses() {
  const { data, bankTransactions, add, set: setRecord, update, remove, getChangelogFor } = useStore();
  const transactions = data.transactions || [];
  const bankTx = bankTransactions || [];

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all"); // "all" | "manual" | "bank"
  const [form, setForm] = useState({
    sprzedawca: "",
    kwota: 0,
    data: "",
    kategoria: "Inne",
    opis: "",
    kanał: "stacjonarny" as const,
    cykliczny: false,
    okres: "miesiąc" as const,
    dzieńPłatności: 1,
    statusOpłacenia: "nieopłacone" as const,
  });
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteName, setDeleteName] = useState("");
  const [deleteRelated, setDeleteRelated] = useState({ count: 0, types: [] as string[] });
  const [logId, setLogId] = useState<string | null>(null);
  const [logTyp, setLogTyp] = useState("");

  const availableCats = useMemo(() => {
    const bankCatNames = [...new Set(bankTx.map((t) => t.kategoria))];
    const manualCatNames = [...new Set(transactions.map((t) => t.kategoria))];
    return [...new Set([...DEFAULT_CATEGORIES, ...manualCatNames, ...bankCatNames])];
  }, [transactions, bankTx]);

  // Manual expenses (with statusOpłacenia field)
  const manualExpenses = transactions.filter((t) => t.kierunek === "wydatek");

  // Bank expenses (read-only, from ZESTAWIENIA)
  const bankExpenses = bankTx.filter((t: any) => t.kierunek === "wydatek");

  // Combined list for display
  const allExpenses = useMemo(() => {
    const manual = manualExpenses.map((e) => ({ ...e, _source: "manual", _isBank: false }));
    const bank = bankExpenses.map((e) => ({ ...e, _source: "bank", _isBank: true }));
    return [...manual, ...bank];
  }, [manualExpenses, bankExpenses]);

  const filtered = useMemo(() => {
    return allExpenses.filter((e: any) => {
      const matchSearch = search
        ? (e.sprzedawca || "").toLowerCase().includes(search.toLowerCase()) ||
          (e.kategoria || "").toLowerCase().includes(search.toLowerCase()) ||
          (e.opis || "").toLowerCase().includes(search.toLowerCase())
        : true;
      const matchCat = catFilter ? e.kategoria === catFilter : true;
      const matchStatus = statusFilter ? e.statusOpłacenia === statusFilter : true;
      const matchSource = sourceFilter === "all"
        ? true
        : sourceFilter === "manual"
        ? e._source === "manual"
        : e._source === "bank";
      return matchSearch && matchCat && matchStatus && matchSource;
    });
  }, [allExpenses, search, catFilter, statusFilter, sourceFilter]);

  const handleSave = useCallback(async () => {
    const missing: string[] = [];
    if (!form.sprzedawca) missing.push("sprzedawcę");
    if (!form.kwota) missing.push("kwotę");
    if (!form.data) missing.push("datę");
    if (missing.length) return alert("Uzupełnij wymagane pola: " + missing.join(", ") + ".");

    const entry: any = {
      data: form.data,
      kwota: form.kwota,
      kierunek: "wydatek" as const,
      kategoria: form.kategoria,
      sprzedawca: form.sprzedawca,
      kanał: form.kanał,
      status: "potwierdzony" as const,
      opis: form.opis,
    };
    if (form.cykliczny) {
      entry.templateId = undefined;
      entry.cyklOkres = form.okres;
      entry.cyklDzieńPłatności = form.dzieńPłatności;
      entry.statusOpłacenia = form.statusOpłacenia;
      await add("templates", {
        nazwa: form.sprzedawca,
        kwota: form.kwota,
        okres: form.okres,
        dzieńPłatności: form.dzieńPłatności,
        kategoria: form.kategoria,
        sprzedawca: form.sprzedawca,
        aktywny: true,
      } as any);
    } else {
      entry.statusOpłacenia = form.statusOpłacenia;
    }

    if (editingId) {
      await update("transactions", editingId, entry as any);
    } else {
      await add("transactions", entry as any);
    }
    setOpen(false);
  }, [form, editingId, add, update]);

  const handleEdit = (e: any) => {
    setForm({
      sprzedawca: e.sprzedawca || "",
      kwota: e.kwota,
      data: e.data,
      kategoria: e.kategoria,
      opis: e.opis || "",
      kanał: e.kanał || "stacjonarny",
      cykliczny: !!e.templateId,
      okres: e.cyklOkres || "miesiąc",
      dzieńPłatności: e.cyklDzieńPłatności || 1,
      statusOpłacenia: e.statusOpłacenia || "nieopłacone",
    });
    setEditingId(e.id);
    setOpen(true);
  };

  const handleDelete = (id: string, name: string) => {
    const receiptItems = data.receiptItems || [];
    const relatedItems = receiptItems.filter((i) => i.transactionId === id);
    setDeleteId(id);
    setDeleteName(name);
    setDeleteRelated({
      count: relatedItems.length,
      types: relatedItems.length ? ["pozycje paragonu"] : [],
    });
    setOpen(false);
  };

  const handleDeleteConfirmed = async (option: "detach" | "cascade" | "cancel") => {
    if (!deleteId) return;
    if (option === "cancel") {
      setDeleteId(null);
      return;
    }
    if (option === "cascade") {
      const receiptItems = data.receiptItems || [];
      const relatedItems = receiptItems.filter((i) => i.transactionId === deleteId);
      for (const item of relatedItems) {
        await remove("receiptItems", item.id);
      }
    }
    await remove("transactions", deleteId);
    setDeleteId(null);
    setDeleteName("");
    setDeleteRelated({ count: 0, types: [] });
  };

  const handleShowLog = (id: string) => {
    setLogId(id);
    setLogTyp("transakcja");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Wydatki</h2>
          <p className="text-[#8a8a8a] text-sm">Pełna obsługa wydatków: dodawanie, edycja, usuwanie, kategorie</p>
        </div>
        <Button variant="primary" onClick={() => { setForm({ sprzedawca: "", kwota: 0, data: "", kategoria: "Inne", opis: "", kanał: "stacjonarny", cykliczny: false, okres: "miesiąc", dzieńPłatności: 1, statusOpłacenia: "nieopłacone" }); setEditingId(null); setOpen(true); }}>
          <Plus size={20} /> Dodaj wydatek
        </Button>
      </div>

      <Card>
        <div className="p-4">
          <div className="flex gap-3 mb-6">
            <Input label="Szukaj wydatków" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Sprzedawca, kategoria lub opis…" className="flex-1" />
            <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              <option value="">Wszystkie kategorie</option>
              {availableCats.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              <option value="all">Wszystkie źródła</option>
              <option value="manual">Tylko ręczne</option>
              <option value="bank">Tylko bankowe (ZESTAWIENIA)</option>
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              <option value="">Wszystkie</option>
              <option value="opłacone">Opłacone</option>
              <option value="nieopłacone">Nieopłacone</option>
            </select>
          </div>
          {filtered.length ? (
            <div className="space-y-2">
              {filtered.map((e: any) => {
                const isBank = e._source === "bank";
                const bankLabel = isBank ? e.bankSource || e.bank || "ZESTAWIENIA" : null;
                return (
                  <div key={e.id} className="flex items-center justify-between p-3 rounded-xl border border-[#2a2a2a] bg-[#141414]">
                    <div className="flex-1">
                      <div className="flex items-center gap-1">
                        <div className="font-bold text-[#eaeaea] text-sm">{e.sprzedawca || e.kategoria}</div>
                        {isBank && <span className="px-2 py-0.5 rounded border border-[#38bdf8]/50 text-[#38bdf8] text-[10px] font-bold">bank</span>}
                      </div>
                      <div className="text-xs text-[#8a8a8a]">{formatDatePL(e.data)} {e.sprzedawca ? " · " + e.sprzedawca : ""}{bankLabel ? " · " + bankLabel : ""}</div>
                      <div className="mt-1 flex items-center gap-1">
                        <Badge variant="expense">{e.kategoria}</Badge>
                        {e.cyklOkres && (
                          <span className="px-2 py-0.5 rounded border border-[#f59e0b]/50 text-[#fbbf24] text-[10px] font-bold">cykliczny ({e.cyklOkres})</span>
                        )}
                        {isBank && <span className="px-2 py-0.5 rounded border border-[#2a2a2a]/50 text-[#8a8a8a] text-[10px] font-bold">źródło bankowe</span>}
                        <button onClick={(ev) => { ev.stopPropagation(); handleShowLog(e.id); }} className="text-[10px] text-[#8a8a8a] underline hover:text-white">Historia</button>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`font-bold ${isBank ? "text-[#ef4444]" : e.statusOpłacenia === "opłacone" ? "text-[#22c55e]" : "text-[#ef4444]"}`}>
                        -{formatPLN(e.kwota)}
                      </div>
                      <div className="flex gap-1 mt-1">
                        {!isBank && (
                          <>
                            <Badge variant={e.statusOpłacenia === "opłacone" ? "default" : "expense"} className="text-[10px]">{e.statusOpłacenia}</Badge>
                            <Button variant="ghost" size="sm" onClick={(ev) => { ev.stopPropagation(); handleEdit(e); }}>Edytuj</Button>
                            <Button variant="danger" size="sm" onClick={(ev) => { ev.stopPropagation(); handleDelete(e.id, e.sprzedawca || e.kategoria); }}>Usuń</Button>
                          </>
                        )}
                        {isBank && <span className="text-[10px] text-[#8a8a8a]">odczyt z ZESTAWIENIA</span>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState icon={<CreditCard size={32} strokeWidth={2} />} title="Brak wydatków" description="Dodaj pierwszy wydatek, aby zacząć śledzić finanse." />
          )}
        </div>
      </Card>

      <Modal isOpen={open} onClose={() => setOpen(false)} title={editingId ? "Edytuj wydatek" : "Nowy wydatek"}>
        <div className="space-y-4">
          <Input label="Sprzedawca" value={form.sprzedawca} onChange={(e) => setForm({ ...form, sprzedawca: e.target.value })} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Kwota (PLN)" type="number" value={form.kwota} onChange={(e) => setForm({ ...form, kwota: parseFloat(e.target.value) || 0 })} />
            <Input label="Data" type="date" value={form.data} onChange={(e) => setForm({ ...form, data: e.target.value })} />
          </div>
          <select value={form.kategoria} onChange={(e) => setForm({ ...form, kategoria: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
            {availableCats.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <Input label="Opis (opcjonalnie)" value={form.opis} onChange={(e) => setForm({ ...form, opis: e.target.value })} />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.cykliczny} onChange={(e) => setForm({ ...form, cykliczny: e.target.checked })} className="rounded border-[#2a2a2a] bg-[#1e1e1e] text-[#e61e1e] focus:ring-[#e61e1e]"/> Cykliczny
            </label>
            <select value={form.okres} onChange={(e) => setForm({ ...form, okres: e.target.value })} disabled={!form.cykliczny} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              {PERIODS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <Input label="Dzień płatności" type="number" min="1" max="31" value={form.dzieńPłatności} onChange={(e) => setForm({ ...form, dzieńPłatności: parseInt(e.target.value) || 1 })} disabled={!form.cykliczny} />
          </div>
          <select value={form.statusOpłacenia} onChange={(e) => setForm({ ...form, statusOpłacenia: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
            {PAY_STATUS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave}>{editingId ? "Zapisz zmiany" : "Dodaj wydatek"}</Button>
          </div>
        </div>
      </Modal>

      <DeleteConfirm
        isOpen={!!deleteId}
        onClose={() => { setDeleteId(null); setDeleteName(""); setDeleteRelated({ count: 0, types: [] }); }}
        onDelete={handleDeleteConfirmed}
        recordName={deleteName}
        relatedCount={deleteRelated.count}
        relatedTypes={deleteRelated.types}
      />

      <ChangeLogView isOpen={!!logId} onClose={() => setLogId(null)} rekordId={logId || ""} _typ={logTyp} />
    </div>
  );
}

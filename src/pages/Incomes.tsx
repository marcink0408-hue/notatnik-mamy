// Notatnik Mamy – Przychody (pages/Incomes.tsx).
// Widok czyta i edytuje wyłącznie przez wspólny magazyn (useStore / @/lib/store).
// Każdy przychód to transakcja o kierunku "przychód". Opcjonalnie cykliczny (RecurringTemplate).

import { useState, useCallback, useMemo } from "react";
import { useStore } from "@/lib/store";
import { formatPLN, formatDatePL } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { DeleteConfirm } from "@/components/ui/DeleteConfirm";
import { ChangeLogView } from "@/components/ui/ChangeLogView";
import { Plus, TrendingUp, Wallet } from "lucide-react";
import {
  isPayroll,
  isSmartSaver,
  isFamilyTransfer,
  isTransferOwn,
} from "@/lib/bankAggregates";

const SOURCES = ["Wynagrodzenie", "Dodatkowe dochody", "Świadczenia", "Inne przychody"];
const PERIODS = ["miesiąc", "kwartał", "rok"] as const;

// Realny wpływ z banku: przychód bez transferów, Smart Saver i Spłaty karty.
// Wynagrodzenie (Wypłata) jest realnym wpływem i pokazywane jest osobno (NOVIA).
const isBankRealInflow = (t: any): boolean =>
  t.kierunek === "przychód" &&
  !isSmartSaver(t) &&
  !isFamilyTransfer(t) &&
  !isTransferOwn(t) &&
  t.kategoria !== "Spłata karty" &&
  t.kategoria !== "Ignoruj";

export default function Incomes() {
  const { data, bankTransactions, add, update, remove } = useStore();
  const transactions = data.transactions || [];
  const bankTx = bankTransactions || [];

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [srcFilter, setSrcFilter] = useState("");
  const [sourceBankFilter, setSourceBankFilter] = useState<"all" | "manual" | "bank">("all");
  const [form, setForm] = useState({
    sprzedawca: "Wynagrodzenie",
    kwota: 0,
    data: "",
    kategoria: "Wynagrodzenie",
    opis: "",
    kanał: "stacjonarny" as const,
    cykliczny: false,
    okres: "miesiąc" as const,
    dzieńPłatności: 1,
  });
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteName, setDeleteName] = useState("");
  const [logId, setLogId] = useState<string | null>(null);
  const [logTyp, setLogTyp] = useState("");

  // Ręczne przychody (wpisane przez użytkownika)
  const manualIncomes = transactions.filter((t) => t.kierunek === "przychód");

  // Realne wpływy z banku (ZESTAWIENIA → Firebase) – bez transferów i Smart Saver
  const bankInflows = bankTx.filter(isBankRealInflow);
  const bankPayroll = bankTx.filter(isPayroll);
  const bankOtherInflows = bankTx.filter((t) => isBankRealInflow(t) && !isPayroll(t));

  const availableSources = useMemo(() => {
    const bankSources = [...new Set(bankInflows.map((t) => t.sprzedawca || t.kategoria))];
    const names = [...new Set(transactions.map((t) => t.sprzedawca))];
    return [...new Set([...SOURCES, ...names, ...bankSources])];
  }, [transactions, bankInflows]);

  const allIncomes = useMemo(() => {
    const manual = manualIncomes.map((i) => ({ ...i, _source: "manual", _isBank: false }));
    const bank = bankInflows.map((i) => ({ ...i, _source: "bank", _isBank: true }));
    return [...manual, ...bank].sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")));
  }, [manualIncomes, bankInflows]);

  const filtered = useMemo(() => {
    return allIncomes.filter((i) => {
      const matchSearch = search
        ? (i.sprzedawca || "").toLowerCase().includes(search.toLowerCase()) ||
          (i.kategoria || "").toLowerCase().includes(search.toLowerCase()) ||
          (i.opis || "").toLowerCase().includes(search.toLowerCase())
        : true;
      const matchSrc = srcFilter ? i.sprzedawca === srcFilter : true;
      const matchBank =
        sourceBankFilter === "all"
          ? true
          : sourceBankFilter === "manual"
          ? i._source === "manual"
          : i._source === "bank";
      return matchSearch && matchSrc && matchBank;
    });
  }, [allIncomes, search, srcFilter, sourceBankFilter]);

  const totalManual = manualIncomes.reduce((acc, i) => acc + i.kwota, 0);
  const totalBankPayroll = bankPayroll.reduce((acc, i) => acc + i.kwota, 0);
  const totalBankOther = bankOtherInflows.reduce((acc, i) => acc + i.kwota, 0);
  const totalBank = totalBankPayroll + totalBankOther;
  const total = totalManual + totalBank;

  const handleSave = useCallback(async () => {
    const missing: string[] = [];
    if (!form.sprzedawca) missing.push("źródło");
    if (!form.kwota) missing.push("kwotę");
    if (!form.data) missing.push("datę");
    if (missing.length) return alert("Uzupełnij wymagane pola: " + missing.join(", ") + ".");

    const entry = {
      data: form.data,
      kwota: form.kwota,
      kierunek: "przychód" as const,
      kategoria: form.kategoria,
      sprzedawca: form.sprzedawca,
      kanał: form.kanał,
      status: "potwierdzony" as const,
      opis: form.opis,
      templateId: form.cykliczny ? undefined : undefined,
    };

    if (editingId) {
      await update("transactions", editingId, entry as any);
    } else {
      const tid = await add("transactions", entry as any);
      if (form.cykliczny) {
        await add("templates", {
          nazwa: form.sprzedawca,
          kwota: form.kwota,
          okres: form.okres,
          dzieńPłatności: form.dzieńPłatności,
          kategoria: form.kategoria,
          sprzedawca: form.sprzedawca,
          aktywny: true,
        } as any);
      }
    }
    setOpen(false);
  }, [form, editingId, add, update]);

  const handleEdit = (i: any) => {
    setForm({
      sprzedawca: i.sprzedawca || "Wynagrodzenie",
      kwota: i.kwota,
      data: i.data,
      kategoria: i.kategoria,
      opis: i.opis || "",
      kanał: i.kanał || "stacjonarny",
      cykliczny: !!i.templateId,
      okres: "miesiąc",
      dzieńPłatności: 1,
    });
    setEditingId(i.id);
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
    await remove("transactions", deleteId);
    setDeleteId(null);
    setDeleteName("");
  };

  const handleShowLog = (id: string) => {
    setLogId(id);
    setLogTyp("transakcja");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Przychody</h2>
          <p className="text-[#8a8a8a] text-sm">
            Wynagrodzenia, świadczenia i dodatkowe dochody z wyciągu bankowego oraz ręczne wpływy
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="primary" onClick={() => { setForm({ sprzedawca: "Wynagrodzenie", kwota: 0, data: "", kategoria: "Wynagrodzenie", opis: "", kanał: "stacjonarny" }); setEditingId(null); setOpen(true); }}>
            <Plus size={20} /> Dodaj przychód
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setSourceBankFilter("all")}>Wszystkie</Button>
          <Button variant="ghost" size="sm" onClick={() => setSourceBankFilter("manual")}>Tylko ręczne</Button>
          <Button variant="ghost" size="sm" onClick={() => setSourceBankFilter("bank")}>Tylko bankowe</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 text-center">
          <div className="text-xs font-bold text-[#22c55e] uppercase">Ręczne wpływy</div>
          <div className="text-3xl font-bold text-[#eaeaea]">+{formatPLN(totalManual)}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 text-center">
          <div className="text-xs font-bold text-[#a78bfa] uppercase">Wynagrodzenie NOVIA (bank)</div>
          <div className="text-3xl font-bold text-[#eaeaea]">+{formatPLN(totalBankPayroll)}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 text-center">
          <div className="text-xs font-bold text-[#22c55e] uppercase">Inne realne wpływy (bank)</div>
          <div className="text-3xl font-bold text-[#eaeaea]">+{formatPLN(totalBankOther)}</div>
        </div>
        <div className="rounded-2xl border border-[#22c55e] bg-[#141414] p-6 text-center">
          <div className="text-xs font-bold text-[#22c55e] uppercase">Łącznie realne wpływy</div>
          <div className="text-3xl font-bold text-[#22c55e]">+{formatPLN(total)}</div>
        </div>
      </div>

      {bankTx.length > 0 && (
        <div className="rounded-xl border border-[#2a2a2a]/50 bg-[#141414]/40 p-3 mb-2">
          <div className="flex items-center gap-2 text-xs text-[#8a8a8a] font-bold mb-2">
            <Wallet size={14} className="shrink-0" />
            <span>Źródło wpływów bankowych: ZESTAWIENIA → Firebase (transakcje nie podlegają edycji w tej zakładce)</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-[#8a8a8a]">Wpływy bankowe ogółem:</span>
            <span className="font-bold text-[#22c55e]">{formatPLN(totalBank)}</span>
          </div>
          <div className="flex justify-between text-sm pt-1">
            <span className="text-[#8a8a8a]">z tego wynagrodzenie NOVIA:</span>
            <span className="font-bold text-[#a78bfa]">{formatPLN(totalBankPayroll)}</span>
          </div>
          <div className="flex justify-between text-sm pt-1">
            <span className="text-[#8a8a8a]">Wykluczone (transfery, Smart Saver, Spłata karty):</span>
            <span className="text-[#8a8a8a] font-bold">nie doliczone do przychodów</span>
          </div>
        </div>
      )}

      <Card>
        <div className="p-4">
          <div className="flex gap-3 mb-6">
            <Input label="Szukaj przychodów" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Źródło lub opis…" className="flex-1" />
            <select value={srcFilter} onChange={(e) => setSrcFilter(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              <option value="">Wszystkie źródła</option>
              {availableSources.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          {filtered.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#1e1e1e]">
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Data</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Źródło</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kwota</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Opis</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Cykliczny</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Akcje</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((i) => {
                    const isBank = i._source === "bank";
                    return (
                      <tr key={i.id} className="border-b border-[#2a2a2a]/50 hover:bg-[#1e1e1e]/50">
                        <td className="px-4 py-3 text-xs text-[#eaeaea]">{formatDatePL(i.data)}</td>
                        <td className="px-4 py-3 text-xs text-[#eaeaea] font-bold">
                          {i.sprzedawca}
                          {isBank && <span className="ml-2 px-2 py-0.5 rounded border border-[#38bdf8]/50 text-[#38bdf8] text-[10px] font-bold">bank</span>}
                        </td>
                        <td className="px-4 py-3 text-xs font-bold text-[#22c55e]">+{formatPLN(i.kwota)}</td>
                        <td className="px-4 py-3 text-xs text-[#8a8a8a]">{i.opis || (i as any).originalTitle || "-"}</td>
                        <td className="px-4 py-3 text-xs">
                          {i.kategoria === "Wypłata" ? (
                            <span className="px-2 py-0.5 rounded border border-[#a78bfa]/50 text-[#a78bfa] text-[10px] font-bold">wynagrodzenie</span>
                          ) : (i as any).templateId ? (
                            <span className="px-2 py-0.5 rounded border border-[#f59e0b]/50 text-[#fbbf24] text-[10px] font-bold">cykliczny</span>
                          ) : (
                            <span className="text-[10px] text-[#8a8a8a]">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3"><div className="flex gap-1">
                          {!isBank && (
                            <>
                              <Button variant="ghost" size="sm" onClick={(ev) => { ev.stopPropagation(); handleEdit(i); }}>Edytuj</Button>
                              <Button variant="danger" size="sm" onClick={(ev) => { ev.stopPropagation(); handleDelete(String(i.id), i.sprzedawca || ""); }}>Usuń</Button>
                              <button onClick={(ev) => { ev.stopPropagation(); handleShowLog(String(i.id)); }} className="text-[10px] text-[#8a8a8a] underline hover:text-white ml-2">Historia</button>
                            </>
                          )}
                          {isBank && <span className="text-[10px] text-[#8a8a8a]">źródło: ZESTAWIENIA</span>}
                        </div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={<TrendingUp size={32} strokeWidth={2} />} title="Brak przychodów" description="Dodaj pierwszy przychód." />
          )}
        </div>
      </Card>

      <Modal isOpen={open} onClose={() => setOpen(false)} title={editingId ? "Edytuj przychód" : "Nowy przychód"}>
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <select value={form.sprzedawca} onChange={(e) => setForm({ ...form, sprzedawca: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              {availableSources.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <Input label="Kwota (PLN)" type="number" value={form.kwota} onChange={(e) => setForm({ ...form, kwota: parseFloat(e.target.value) || 0 })} />
          </div>
          <Input label="Data" type="date" value={form.data} onChange={(e) => setForm({ ...form, data: e.target.value })} />
          <select value={form.kategoria} onChange={(e) => setForm({ ...form, kategoria: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
            {SOURCES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <Input label="Opis" value={form.opis} onChange={(e) => setForm({ ...form, opis: e.target.value })} />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.cykliczny} onChange={(e) => setForm({ ...form, cykliczny: e.target.checked })} className="rounded border-[#2a2a2a] bg-[#1e1e1e] text-[#e61e1e] focus:ring-[#e61e1e]"/> Cykliczny
            </label>
            <select value={form.okres} onChange={(e) => setForm({ ...form, okres: e.target.value })} disabled={!form.cykliczny} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              {PERIODS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <Input label="Dzień płatności" type="number" min="1" max="31" value={form.dzieńPłatności} onChange={(e) => setForm({ ...form, dzieńPłatności: parseInt(e.target.value) || 1 })} disabled={!form.cykliczny} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave}>{editingId ? "Zapisz zmiany" : "Zapisz przychód"}</Button>
          </div>
        </div>
      </Modal>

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

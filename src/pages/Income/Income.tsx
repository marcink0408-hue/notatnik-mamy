import { useState, useCallback } from "react";
import { useRealtime } from "../../hooks/useRealtime";
import { useSyncStatus } from "../../hooks/useSyncStatus";
import { dbService, type AppIncome } from "../../services/database";
import { formatPLN, formatDatePL } from "../../utils/format";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Modal from "../../components/ui/Modal";
import Badge from "../../components/ui/Badge";

const SOURCES = ["Wynagrodzenie", "Dodatkowe dochody", "Świadczenia", "Inne przychody"];
const CATEGORIES = ["Wynagrodzenie", "Dodatkowe dochody", "Świadczenia", "Inne przychody"];

export default function IncomePage({ user }: { user: any }) {
  const { setStatus, online } = useSyncStatus();
  const income = useRealtime<AppIncome>("income");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ source: "Wynagrodzenie", amount: 0, date: "", category: "Wynagrodzenie", description: "" });

  const handleSave = useCallback(() => {
    if (!form.source || !form.amount || !form.date) return alert("Wypełnij źródło, kwotę i datę");
    const entry = {
      source: form.source,
      amount: form.amount,
      date: form.date,
      category: form.category,
      description: form.description,
    };
    if (editingId) {
      dbService.set("income", editingId, entry).then(() => { setOpen(false); setStatus("saved"); }).catch(() => setStatus("error"));
    } else {
      dbService.add("income", entry).then(() => { setOpen(false); setStatus("saved"); }).catch(() => setStatus("error"));
    }
  }, [form, editingId, setStatus]);

  const handleEdit = (i: AppIncome) => {
    setForm({ source: i.source, amount: i.amount, date: i.date, category: i.category, description: i.description || "" });
    setEditingId(i.id);
    setOpen(true);
  };

  const handleDelete = (id: string) => {
    if (!confirm("Na pewno usunąć przychód?")) return;
    dbService.remove("income", id).then(() => setStatus("saved")).catch(() => setStatus("error"));
  };

  const filtered = income.data.filter((i) =>
    i.source.toLowerCase().includes(search.toLowerCase()) ||
    (i.description || "").toLowerCase().includes(search.toLowerCase())
  );

  const total = income.data.reduce((acc, i) => acc + i.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-head font-black text-2xl text-[#5B2C8E]">Przychody</h2>
          <p className="text-[#8E6BC2] text-sm">Wynagrodzenia, świadczenia, dodatkowe dochody</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#FFD599] shadow-[0_4px_0_#FFD599] text-xs font-head">
          <span className="w-2 h-2 rounded-full bg-[#22C55E]"></span>
          <span className="text-[#5B2C8E] font-head font-bold text-sm">Łącznie: {formatPLN(total)}</span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border-2 border-[#FFD599] shadow-[0_6px_0_#FFD599] overflow-hidden">
        <div className="p-4 border-b border-[#FFD599]">
          <Button variant="primary" onClick={() => { setForm({source:"Wynagrodzenie",amount:0,date:"",category:"Wynagrodzenie",description:""}); setEditingId(null); setOpen(true); }}>
            + Dodaj przychód
          </Button>
        </div>
        <div className="p-4">
          <Input label="Szukaj przychodów" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Źródło lub opis…" className="mb-4" />
          {filtered.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FFF8E1]">
                    <th className="px-4 py-3 text-xs font-head font-bold text-[#8E6BC2] border-b border-[#FFD599]">Data</th>
                    <th className="px-4 py-3 text-xs font-head font-bold text-[#8E6BC2] border-b border-[#FFD599]">Źródło</th>
                    <th className="px-4 py-3 text-xs font-head font-bold text-[#8E6BC2] border-b border-[#FFD599]">Kwota</th>
                    <th className="px-4 py-3 text-xs font-head font-bold text-[#8E6BC2] border-b border-[#FFD599]">Opis</th>
                    <th className="px-4 py-3 text-xs font-head font-bold text-[#8E6BC2] border-b border-[#FFD599]">Akcje</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((i) => (
                    <tr key={i.id} className="border-b border-[#FFD599]/50 hover:bg-[#FFF8E1]/50">
                      <td className="px-4 py-3 text-xs text-[#5B2C8E]">{formatDatePL(i.date)}</td>
                      <td className="px-4 py-3 text-xs text-[#5B2C8E] font-head">{i.source}</td>
                      <td className="px-4 py-3 text-xs font-head font-bold text-[#065F46]">+{formatPLN(i.amount)}</td>
                      <td className="px-4 py-3 text-xs text-[#8E6BC2]">{i.description || "-"}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" onClick={() => handleEdit(i)}>Edytuj</Button>
                          <Button variant="danger" size="sm" onClick={() => handleDelete(i.id)}>Usuń</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="w-16 h-16 rounded-2xl bg-[#FFF8E1] flex items-center justify-center mx-auto mb-4 text-[#8E6BC2]">💰</div>
              <h3 className="font-head font-bold text-[#5B2C8E] text-lg mb-2">Brak przychodów</h3>
              <p className="text-[#8E6BC2] text-sm max-w-xs mx-auto">Dodaj pierwszy przychód.</p>
            </div>
          )}
        </div>
      </div>

      <Modal isOpen={open} onClose={() => setOpen(false)} title={editingId ? "Edytuj przychód" : "Nowy przychód"}>
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <select value={form.source} onChange={(e) => setForm({...form, source: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border-2 border-[#FFD599] bg-[#FFF8E1] text-[#5B2C8E] text-sm font-head">
              {SOURCES.map((s) => (<option key={s} value={s}>{s}</option>))}
            </select>
            <Input label="Kwota (PLN)" type="number" value={form.amount} onChange={(e) => setForm({...form, amount: parseFloat(e.target.value) || 0})} />
          </div>
          <Input label="Data" type="date" value={form.date} onChange={(e) => setForm({...form, date: e.target.value})} />
          <select value={form.category} onChange={(e) => setForm({...form, category: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border-2 border-[#FFD599] bg-[#FFF8E1] text-[#5B2C8E] text-sm font-head">
            {CATEGORIES.map((c) => (<option key={c} value={c}>{c}</option>))}
          </select>
          <Input label="Opis" value={form.description} onChange={(e) => setForm({...form, description: e.target.value})} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave} disabled={!online}>{editingId ? "Zapisz zmiany" : "Zapisz przychód"}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

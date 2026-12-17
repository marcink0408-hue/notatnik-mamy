import { useState, useCallback } from "react";
import { useRealtime } from "@/hooks/useRealtime";
import { dbService, type AppMedia } from "@/services/database";
import { formatPLN, formatDatePL } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FileUpload } from "@/components/ui/FileUpload";
import { Plus, Receipt } from "lucide-react";

const TYPES = ["Prąd", "Gaz", "Woda", "Czynsz", "Internet", "Telefon", "Inne"];

export default function Bills() {
  const bills = useRealtime<AppMedia>("media");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ type: "Prąd", amount: 0, date: "", periodFrom: "", periodTo: "", category: "Rachunki i media", description: "" });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const handleFileSelect = useCallback((file: File) => {
    setSelectedFile(file);
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (e) => setPreview(e.target?.result as string | null);
      reader.readAsDataURL(file);
    } else { setPreview(null); }
  }, []);

  const handleSave = useCallback(() => {
    if (!form.amount || !form.date) return alert("Wypełnij kwotę i datę");
    const entry = { type: form.type, amount: form.amount, date: form.date, periodFrom: form.periodFrom, periodTo: form.periodTo, category: form.category, description: form.description };
    if (editingId) {
      dbService.set("media", editingId, entry).then(() => setOpen(false)).catch(() => {});
    } else {
      dbService.add("media", entry).then(() => setOpen(false)).catch(() => {});
    }
  }, [form, editingId]);

  const handleEdit = (m: AppMedia) => {
    setForm({ type: m.type, amount: m.amount, date: m.date, periodFrom: m.periodFrom || "", periodTo: m.periodTo || "", category: m.category, description: m.description || "" });
    setEditingId(m.id);
    setSelectedFile(null);
    setPreview(m.fileUrl || null);
    setOpen(true);
  };

  const handleDelete = (id: string) => {
    if (!confirm("Na pewno usunąć rachunek?")) return;
    dbService.remove("media", id).catch(() => {});
  };

  const filtered = bills.data.filter((m) => m.type.toLowerCase().includes(search.toLowerCase()) || (m.description || "").toLowerCase().includes(search.toLowerCase()));
  const total = bills.data.reduce((acc, m) => acc + m.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Rachunki</h2>
          <p className="text-[#8a8a8a] text-sm">Prąd, gaz, woda, czynsz, internet i więcej – historia i terminy</p>
        </div>
        <Button variant="primary" onClick={() => { setForm({ type: "Prąd", amount: 0, date: "", periodFrom: "", periodTo: "", category: "Rachunki i media", description: "" }); setEditingId(null); setSelectedFile(null); setPreview(null); setOpen(true); }}>
          <Plus size={20} /> Dodaj rachunek
        </Button>
      </div>

      <div className="bg-[#141414] rounded-xl border border-[#2a2a2a] p-4 mb-4">
        <div className="text-right">
          <div className="font-bold text-2xl text-[#e61e1e]">{formatPLN(total)}</div>
          <div className="text-xs text-[#8a8a8a]">Łącznie rachunki</div>
        </div>
      </div>

      <Card>
        <div className="p-4">
          <Input label="Szukaj rachunków" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Typ lub opis…" className="mb-4" />
          {filtered.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#1e1e1e]">
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Typ</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Data</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Okres</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kwota</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Opis</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Akcje</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((m) => (
                    <tr key={m.id} className="border-b border-[#2a2a2a]/50 hover:bg-[#1e1e1e]/50">
                      <td className="px-4 py-3 text-xs text-[#eaeaea] font-bold">{m.type}</td>
                      <td className="px-4 py-3 text-xs text-[#eaeaea]">{formatDatePL(m.date)}</td>
                      <td className="px-4 py-3 text-xs text-[#8a8a8a]">{m.periodFrom || "-"} – {m.periodTo || "-"}</td>
                      <td className="px-4 py-3 text-xs font-bold text-[#e61e1e]">{formatPLN(m.amount)}</td>
                      <td className="px-4 py-3 text-xs text-[#8a8a8a]">{m.description || "-"}</td>
                      <td className="px-4 py-3"><div className="flex gap-1"><Button variant="ghost" size="sm" onClick={() => handleEdit(m)}>Edytuj</Button><Button variant="danger" size="sm" onClick={() => handleDelete(m.id)}>Usuń</Button></div></td>
                    </tr>
                  ))}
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
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <Input label="Kwota (PLN)" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: parseFloat(e.target.value) || 0 })} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input label="Data" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            <Input label="Okres od" type="date" value={form.periodFrom} onChange={(e) => setForm({ ...form, periodFrom: e.target.value })} />
            <Input label="Okres do" type="date" value={form.periodTo} onChange={(e) => setForm({ ...form, periodTo: e.target.value })} />
          </div>
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
            <option value="Rachunki i media">Rachunki i media</option>
            <option value="Inne">Inne</option>
          </select>
          <Input label="Opis" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="pt-2">
            <FileUpload accept=".pdf,.jpg,.jpeg,.png" label="Załącznik (opcjonalnie)" />
          </div>
          {selectedFile && preview && (
            <div className="mt-3"><img src={preview} alt="Podgląd" className="w-32 h-32 object-cover rounded-lg border border-[#2a2a2a]" /></div>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave}>{editingId ? "Zapisz zmiany" : "Zapisz rachunek"}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

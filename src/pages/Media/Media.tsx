import { useState, useCallback } from "react";
import { useRealtime } from "../../hooks/useRealtime";
import { useSyncStatus } from "../../hooks/useSyncStatus";
import { dbService, type AppMedia } from "../../services/database";
import { formatPLN, formatDatePL } from "../../utils/format";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import FileUpload from "../../components/ui/FileUpload";
import Modal from "../../components/ui/Modal";
import Badge from "../../components/ui/Badge";

const TYPES = ["Prąd", "Gaz", "Woda", "Czynsz", "Internet", "Telefon", "Inne"];

export default function MediaPage({ user }: { user: any }) {
  const { setStatus, online } = useSyncStatus();
  const media = useRealtime<AppMedia>("media");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ type: "Prąd", amount: 0, date: "", periodFrom: "", periodTo: "", category: "Rachunki i media", description: "", fileUrl: "", storagePath: "" });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const handleFileSelect = useCallback((file: File) => {
    setSelectedFile(file);
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (e) => setPreview(e.target?.result as string | null);
      reader.readAsDataURL(file);
    } else {
      setPreview(null);
    }
  }, []);

  const handleSave = useCallback(() => {
    if (!form.amount || !form.date) return alert("Wypełnij kwotę i datę");
    const entry = {
      type: form.type,
      amount: form.amount,
      date: form.date,
      periodFrom: form.periodFrom,
      periodTo: form.periodTo,
      category: form.category,
      description: form.description,
      fileUrl: form.fileUrl,
      storagePath: form.storagePath,
    };
    if (editingId) {
      dbService.set("media", editingId, entry).then(() => { setOpen(false); setStatus("saved"); }).catch(() => setStatus("error"));
    } else {
      dbService.add("media", entry).then(() => { setOpen(false); setStatus("saved"); }).catch(() => setStatus("error"));
    }
  }, [form, editingId, setStatus]);

  const handleEdit = (m: AppMedia) => {
    setForm({ type: m.type, amount: m.amount, date: m.date, periodFrom: m.periodFrom || "", periodTo: m.periodTo || "", category: m.category, description: m.description || "", fileUrl: m.fileUrl || "", storagePath: m.storagePath || "" });
    setSelectedFile(null);
    setPreview(m.fileUrl || null);
    setEditingId(m.id);
    setOpen(true);
  };

  const handleDelete = (id: string) => {
    if (!confirm("Na pewno usunąć rachunek?")) return;
    dbService.remove("media", id).then(() => setStatus("saved")).catch(() => setStatus("error"));
  };

  const filtered = media.data.filter((m) =>
    m.type.toLowerCase().includes(search.toLowerCase()) ||
    (m.description || "").toLowerCase().includes(search.toLowerCase())
  );

  const total = media.data.reduce((acc, m) => acc + m.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-head font-black text-2xl text-[#5B2C8E]">Media i rachunki</h2>
          <p className="text-[#8E6BC2] text-sm">Prąd, gaz, woda, czynsz, internet i więcej</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#FFD599] shadow-[0_4px_0_#FFD599] text-xs font-head">
          <span className="w-2 h-2 rounded-full bg-[#22C55E]"></span>
          <span className="text-[#5B2C8E] font-head font-bold text-sm">Łącznie: {formatPLN(total)}</span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border-2 border-[#FFD599] shadow-[0_6px_0_#FFD599] overflow-hidden">
        <div className="p-4 border-b border-[#FFD599]">
          <Button variant="primary" onClick={() => { setForm({type:"Prąd",amount:0,date:"",periodFrom:"",periodTo:"",category:"Rachunki i media",description:"",fileUrl:"",storagePath:""}); setSelectedFile(null); setPreview(null); setEditingId(null); setOpen(true); }}>
            + Dodaj rachunek
          </Button>
        </div>
        <div className="p-4">
          <Input label="Szukaj rachunków" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Typ lub opis…" className="mb-4" />
          {filtered.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FFF8E1]">
                    <th className="px-4 py-3 text-xs font-head font-bold text-[#8E6BC2] border-b border-[#FFD599]">Typ</th>
                    <th className="px-4 py-3 text-xs font-head font-bold text-[#8E6BC2] border-b border-[#FFD599]">Data</th>
                    <th className="px-4 py-3 text-xs font-head font-bold text-[#8E6BC2] border-b border-[#FFD599]">Okres</th>
                    <th className="px-4 py-3 text-xs font-head font-bold text-[#8E6BC2] border-b border-[#FFD599]">Kwota</th>
                    <th className="px-4 py-3 text-xs font-head font-bold text-[#8E6BC2] border-b border-[#FFD599]">Opis</th>
                    <th className="px-4 py-3 text-xs font-head font-bold text-[#8E6BC2] border-b border-[#FFD599]">Akcje</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((m) => (
                    <tr key={m.id} className="border-b border-[#FFD599]/50 hover:bg-[#FFF8E1]/50">
                      <td className="px-4 py-3 text-xs text-[#5B2C8E] font-head">{m.type}</td>
                      <td className="px-4 py-3 text-xs text-[#5B2C8E]">{formatDatePL(m.date)}</td>
                      <td className="px-4 py-3 text-xs text-[#5B2C8E]">{m.periodFrom || "-"} – {m.periodTo || "-"}</td>
                      <td className="px-4 py-3 text-xs font-head font-bold text-[#4A2270]">{formatPLN(m.amount)}</td>
                      <td className="px-4 py-3 text-xs text-[#8E6BC2]">{m.description || "-"}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" onClick={() => handleEdit(m)}>Edytuj</Button>
                          <Button variant="danger" size="sm" onClick={() => handleDelete(m.id)}>Usuń</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="w-16 h-16 rounded-2xl bg-[#FFF8E1] flex items-center justify-center mx-auto mb-4 text-[#8E6BC2]">⚡</div>
              <h3 className="font-head font-bold text-[#5B2C8E] text-lg mb-2">Brak rachunków</h3>
              <p className="text-[#8E6BC2] text-sm max-w-xs mx-auto">Dodaj pierwszy rachunek mediów.</p>
            </div>
          )}
        </div>
      </div>

      <Modal isOpen={open} onClose={() => setOpen(false)} title={editingId ? "Edytuj rachunek" : "Nowy rachunek mediów"}>
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <select value={form.type} onChange={(e) => setForm({...form, type: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border-2 border-[#FFD599] bg-[#FFF8E1] text-[#5B2C8E] text-sm font-head">
              {TYPES.map((t) => (<option key={t} value={t}>{t}</option>))}
            </select>
            <Input label="Kwota (PLN)" type="number" value={form.amount} onChange={(e) => setForm({...form, amount: parseFloat(e.target.value) || 0})} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input label="Data" type="date" value={form.date} onChange={(e) => setForm({...form, date: e.target.value})} />
            <Input label="Okres od" type="date" value={form.periodFrom} onChange={(e) => setForm({...form, periodFrom: e.target.value})} />
            <Input label="Okres do" type="date" value={form.periodTo} onChange={(e) => setForm({...form, periodTo: e.target.value})} />
          </div>
          <select value={form.category} onChange={(e) => setForm({...form, category: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border-2 border-[#FFD599] bg-[#FFF8E1] text-[#5B2C8E] text-sm font-head">
            <option value="Rachunki i media">Rachunki i media</option>
            <option value="Inne">Inne</option>
          </select>
          <Input label="Opis" value={form.description} onChange={(e) => setForm({...form, description: e.target.value})} />
          <div className="pt-2">
            <FileUpload
              accept=".pdf,.jpg,.jpeg,.png"
              onSelect={handleFileSelect}
              onRemove={() => { setSelectedFile(null); setPreview(null); setForm({...form, fileUrl: "", storagePath: ""}); }}
              selectedFile={selectedFile}
              label="Załącznik (opcjonalnie)"
            />
          </div>
          {selectedFile && preview && (
            <div className="mt-3">
              <img src={preview} alt="Podgląd" className="w-32 h-32 object-cover rounded-lg border border-[#FFD599]" />
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave} disabled={!online}>{editingId ? "Zapisz zmiany" : "Zapisz rachunek"}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

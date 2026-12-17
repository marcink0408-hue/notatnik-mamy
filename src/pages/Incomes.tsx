import { useState, useCallback } from "react";
import { useRealtime } from "@/hooks/useRealtime";
import { dbService, type AppIncome } from "@/services/database";
import { formatPLN, formatDatePL } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FileUpload } from "@/components/ui/FileUpload";
import { Plus, TrendingUp } from "lucide-react";

const SOURCES = ["Wynagrodzenie", "Dodatkowe dochody", "Świadczenia", "Inne przychody"];

export default function Incomes() {
  const incomes = useRealtime<AppIncome>("income");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ source: "Wynagrodzenie", amount: 0, date: "", category: "Wynagrodzenie", description: "", fileId: "", fileName: "", fileType: "", fileSize: 0 });
  const [preparedFile, setPreparedFile] = useState<{ file: File; dataUrl: string } | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const handleFilePrepared = useCallback((file: File, dataUrl: string | null) => {
    if (dataUrl) {
      setPreparedFile({ file, dataUrl });
    } else {
      setPreparedFile(null);
    }
  }, []);

  const handleFileSelect = useCallback((file: File) => {
    setSelectedFile(file);
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (e) => setPreview(e.target?.result as string | null);
      reader.readAsDataURL(file);
    } else { setPreview(null); }
  }, []);

  const handleSave = useCallback(async () => {
    if (!form.source || !form.amount || !form.date) return alert("Wypełnij źródło, kwotę i datę");

    let fileId = form.fileId;

    if (preparedFile && !fileId) {
      try {
        const newFileId = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
        await dbService.setFile(newFileId, preparedFile.file.name, preparedFile.file.type, preparedFile.file.size, preparedFile.dataUrl);
        fileId = newFileId;
      } catch (err) {
        alert("Błąd przesyłania pliku: " + (err as Error).message);
        return;
      }
    }

    const entry = {
      source: form.source,
      amount: form.amount,
      date: form.date,
      category: form.category,
      description: form.description,
      fileId,
      fileName: preparedFile?.file.name || form.fileName,
      fileType: preparedFile?.file.type || form.fileType,
      fileSize: preparedFile?.file.size || form.fileSize,
    };

    if (editingId) {
      dbService.set("income", editingId, entry).then(() => setOpen(false)).catch(() => {});
    } else {
      dbService.add("income", entry).then(() => setOpen(false)).catch(() => {});
    }
  }, [form, editingId, preparedFile]);

  const handleEdit = (i: AppIncome) => {
    setForm({ source: i.source, amount: i.amount, date: i.date, category: i.category, description: i.description || "", fileId: i.fileId || "", fileName: i.fileName || "", fileType: i.fileType || "", fileSize: i.fileSize || 0 });
    setEditingId(i.id);
    setSelectedFile(null);
    setPreview(null);
    setPreparedFile(null);
    setOpen(true);
  };

  const handleDelete = (id: string) => {
    if (!confirm("Na pewno usunąć przychód?")) return;
    dbService.remove("income", id).catch(() => {});
  };

  const inputFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setSelectedFile(f);
    handleFilePrepared(f, null);
    if (f.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (ev) => setPreview(ev.target?.result as string | null);
      reader.readAsDataURL(f);
    } else {
      setPreview(null);
    }
  }, [handleFilePrepared]);

  const filtered = incomes.data.filter((i) => i.source.toLowerCase().includes(search.toLowerCase()) || (i.description || "").toLowerCase().includes(search.toLowerCase()));
  const total = incomes.data.reduce((acc, i) => acc + i.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Przychody</h2>
          <p className="text-[#8a8a8a] text-sm">Wynagrodzenia, świadczenia, dodatkowe dochody</p>
        </div>
        <Button variant="primary" onClick={() => { setForm({ source: "Wynagrodzenie", amount: 0, date: "", category: "Wynagrodzenie", description: "", fileId: "", fileName: "", fileType: "", fileSize: 0 }); setEditingId(null); setSelectedFile(null); setPreview(null); setPreparedFile(null); setOpen(true); }}>
          <Plus size={20} /> Dodaj przychód
        </Button>
      </div>

      <div className="bg-[#141414] rounded-xl border border-[#2a2a2a] p-4 mb-4">
        <div className="text-right">
          <div className="font-bold text-2xl text-[#22c55e]">+{formatPLN(total)}</div>
          <div className="text-xs text-[#8a8a8a]">Łącznie przychody</div>
        </div>
      </div>

      <Card>
        <div className="p-4">
          <Input label="Szukaj przychodów" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Źródło lub opis…" className="mb-4" />
          {filtered.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#1e1e1e]">
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Data</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Źródło</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kwota</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Opis</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Akcje</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((i) => (
                    <tr key={i.id} className="border-b border-[#2a2a2a]/50 hover:bg-[#1e1e1e]/50">
                      <td className="px-4 py-3 text-xs text-[#eaeaea]">{formatDatePL(i.date)}</td>
                      <td className="px-4 py-3 text-xs text-[#eaeaea] font-bold">{i.source}</td>
                      <td className="px-4 py-3 text-xs font-bold text-[#22c55e]">+{formatPLN(i.amount)}</td>
                      <td className="px-4 py-3 text-xs text-[#8a8a8a]">{i.description || "-"}</td>
                      <td className="px-4 py-3"><div className="flex gap-1"><Button variant="ghost" size="sm" onClick={() => handleEdit(i)}>Edytuj</Button><Button variant="danger" size="sm" onClick={() => handleDelete(i.id)}>Usuń</Button></div></td>
                    </tr>
                  ))}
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
            <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              {SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <Input label="Kwota (PLN)" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: parseFloat(e.target.value) || 0 })} />
          </div>
          <Input label="Data" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
            {SOURCES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <Input label="Opis" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="pt-2">
            <FileUpload accept="image/*,application/pdf" label="Załącz dokument (opcjonalnie)" onFilePrepared={handleFilePrepared} selectedFile={preparedFile ? preparedFile.file : null} onRemove={() => { setPreparedFile(null); setForm({ ...form, fileId: "", fileName: "", fileType: "", fileSize: 0 }); }} />
          </div>
          {preparedFile && (
            <div className="mt-2 p-2 rounded-lg border border-[#2a2a2a] bg-[#1e1e1e] text-xs text-[#8a8a8a]">
              {preparedFile.file.name} ({(preparedFile.file.size / 1024).toFixed(1)} kB) gotowy do przesłania
            </div>
          )}
          {selectedFile && preview && (
            <div className="mt-3"><img src={preview} alt="Podgląd" className="w-32 h-32 object-cover rounded-lg border border-[#2a2a2a]" /></div>
          )}
          <input id="incomeFileInput" type="file" accept="image/*,application/pdf" className="hidden" onChange={inputFileChange} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave}>{editingId ? "Zapisz zmiany" : "Zapisz przychód"}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

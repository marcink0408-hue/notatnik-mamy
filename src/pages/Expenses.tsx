import { useState, useCallback, useMemo } from "react";
import { useData } from "@/data/DataContext";
import { formatPLN, formatDatePL } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FileUpload } from "@/components/ui/FileUpload";
import { Plus, CreditCard } from "lucide-react";
import { dbService } from "@/services/database";

const DEFAULT_CATEGORIES = ["Jedzenie", "Dom", "Transport", "Zdrowie", "Rozrywka", "Ubrania", "Rachunki", "Inne"];

export default function Expenses() {
  const { expenses, addRecord, updateRecord, removeRecord, categories } = useData();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [form, setForm] = useState({ name: "", amount: 0, date: "", category: "Inne", description: "", store: "", fileId: "", fileName: "", fileType: "", fileSize: 0 });
  const [preparedFile, setPreparedFile] = useState<{ file: File; dataUrl: string } | null>(null);

  const availableCats = useMemo(() => {
    const catNames = categories.map(c => c.name);
    return [...new Set([...DEFAULT_CATEGORIES, ...catNames])];
  }, [categories]);

  const filtered = useMemo(() => expenses.filter(e => {
    const matchSearch = search ? e.name.toLowerCase().includes(search.toLowerCase()) || (e.store || "").toLowerCase().includes(search.toLowerCase()) : true;
    const matchCat = catFilter ? e.category === catFilter : true;
    return matchSearch && matchCat;
  }), [expenses, search, catFilter]);

  const handleFilePrepared = useCallback((file: File, dataUrl: string | null) => {
    if (dataUrl) {
      setPreparedFile({ file, dataUrl });
    } else {
      setPreparedFile(null);
    }
  }, []);

  const handleSave = useCallback(async () => {
    const missing: string[] = [];
    if (!form.name) missing.push("nazwę");
    if (!form.amount) missing.push("kwotę");
    if (!form.date) missing.push("datę");
    if (missing.length) return alert("Uzupełnij wymagane pola: " + missing.join(", ") + ".");

    let fileId = form.fileId;

    if (preparedFile && !fileId) {
      try {
        const newFileId = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
        await dbService.setFile(newFileId, preparedFile.file.name, preparedFile.file.type, preparedFile.file.size, preparedFile.dataUrl);
        fileId = newFileId;
      } catch (err) {
        alert("Nie udało się załączyć pliku, ale wydatek zostanie zapisany bez załącznika: " + (err as Error).message);
      }
    }

    const entry = {
      name: form.name,
      amount: form.amount,
      date: form.date,
      category: form.category,
      description: form.description,
      store: form.store,
      fileId,
      fileName: preparedFile?.file.name || form.fileName,
      fileType: preparedFile?.file.type || form.fileType,
      fileSize: preparedFile?.file.size || form.fileSize,
    };

    if (editingId) {
      updateRecord("expenses", editingId, entry).then(() => setOpen(false)).catch(() => {});
    } else {
      addRecord("expenses", entry).then(() => setOpen(false)).catch(() => {});
    }
  }, [form, editingId, addRecord, updateRecord, preparedFile]);

  const handleEdit = (e: any) => {
    setForm({ name: e.name, amount: e.amount, date: e.date, category: e.category, description: e.description || "", store: e.store || "", fileId: e.fileId || "", fileName: e.fileName || "", fileType: e.fileType || "", fileSize: e.fileSize || 0 });
    setEditingId(e.id);
    setPreparedFile(null);
    setOpen(true);
  };

  const handleDelete = (id: string) => {
    if (!confirm("Na pewno usunąć wydatek?")) return;
    removeRecord("expenses", id).catch(() => {});
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Wydatki</h2>
          <p className="text-[#8a8a8a] text-sm">Pełna obsługa wydatków: dodawanie, edycja, usuwanie, kategorie, dokumenty</p>
        </div>
        <Button variant="primary" onClick={() => { setForm({ name: "", amount: 0, date: "", category: "Inne", description: "", store: "", fileId: "", fileName: "", fileType: "", fileSize: 0 }); setEditingId(null); setPreparedFile(null); setOpen(true); }}>
          <Plus size={20} /> Dodaj wydatek
        </Button>
      </div>

      <Card>
        <div className="p-4">
          <div className="flex gap-3 mb-6">
            <Input label="Szukaj wydatków" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nazwa lub sklep…" className="flex-1" />
            <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              <option value="">Wszystkie kategorie</option>
              {availableCats.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          {filtered.length ? (
            <div className="space-y-2">
              {filtered.map(e => (
                <div key={e.id} className="flex items-center justify-between p-3 rounded-xl border border-[#2a2a2a] bg-[#141414]">
                  <div className="flex-1">
                    <div className="font-bold text-[#eaeaea] text-sm">{e.name}</div>
                    <div className="text-xs text-[#8a8a8a]">{formatDatePL(e.date)} {e.store ? " · " + e.store : ""}</div>
                    <div className="mt-1 flex items-center gap-1">
                      <Badge variant="expense">{e.category}</Badge>
                      {e.fileId && <Badge variant="document">Dokument</Badge>}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-[#ef4444]">-{formatPLN(e.amount)}</div>
                    <div className="flex gap-1 mt-1">
                      <Button variant="ghost" size="sm" onClick={() => handleEdit(e)}>Edytuj</Button>
                      <Button variant="danger" size="sm" onClick={() => handleDelete(e.id)}>Usuń</Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<CreditCard size={32} strokeWidth={2} />} title="Brak wydatków" description="Dodaj pierwszy wydatek, aby zacząć śledzić finanse." />
          )}
        </div>
      </Card>

      <Modal isOpen={open} onClose={() => setOpen(false)} title={editingId ? "Edytuj wydatek" : "Nowy wydatek"}>
        <div className="space-y-4">
          <Input label="Nazwa" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Kwota (PLN)" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: parseFloat(e.target.value) || 0 })} />
            <Input label="Data" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </div>
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
            {availableCats.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <Input label="Sklep (opcjonalnie)" value={form.store} onChange={(e) => setForm({ ...form, store: e.target.value })} />
          <Input label="Opis (opcjonalnie)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} />
          <div className="pt-2">
            <FileUpload accept="image/*,application/pdf" label="Paragon / dokument" onFilePrepared={handleFilePrepared} selectedFile={preparedFile ? preparedFile.file : null} onRemove={() => { setPreparedFile(null); setForm({ ...form, fileId: "", fileName: "", fileType: "", fileSize: 0 }); }} />
          </div>
          {preparedFile && (
            <div className="mt-2 p-2 rounded-lg border border-[#2a2a2a] bg-[#1e1e1e] text-xs text-[#8a8a8a]">
              {preparedFile.file.name} ({(preparedFile.file.size / 1024).toFixed(1)} kB) gotowy do przesłania
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave}>{editingId ? "Zapisz zmiany" : "Dodaj wydatek"}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

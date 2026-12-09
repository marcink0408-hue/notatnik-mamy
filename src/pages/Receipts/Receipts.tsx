import { useState, useEffect, useCallback } from "react";
import { useRealtime } from "../../hooks/useRealtime";
import { useSyncStatus } from "../../hooks/useSyncStatus";
import { dbService, type AppReceipt } from "../../services/database";
import { formatPLN, formatDatePL } from "../../utils/format";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import FileUpload from "../../components/ui/FileUpload";
import Modal from "../../components/ui/Modal";
import Badge from "../../components/ui/Badge";
import Tesseract from "tesseract.js";

const CATEGORIES = ["Żywność", "Chemia i kosmetyki", "Dom i wyposażenie", "Rachunki i media", "Transport", "Zdrowie", "Dzieci i rodzina", "Ubrania", "Rozrywka", "Inne"];

export default function ReceiptsPage({ user }: { user: any }) {
  const { setStatus, online } = useSyncStatus();
  const receipts = useRealtime<AppReceipt>("receipts");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    store: "", date: "", total: 0, category: "Inne", items: "", description: "", imageUrl: "", storagePath: ""
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrText, setOcrText] = useState("");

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

  const runOcr = useCallback(async () => {
    if (!selectedFile) return;
    if (!selectedFile.type.startsWith("image/")) {
      alert("OCR działa na obrazkach (JPG, PNG).");
      return;
    }
    setOcrLoading(true);
    try {
      const result = await Tesseract.recognize(selectedFile, "pol");
      setOcrText(result.data.text);
      setStatus("saved");
    } catch (err) {
      alert("Błąd OCR: " + (err as Error).message);
      setStatus("error");
    } finally {
      setOcrLoading(false);
    }
  }, [selectedFile, setStatus]);

  const handleSave = useCallback(() => {
    if (!form.store || !form.date) return alert("Wypełnij sklep i datę");
    const entry = {
      store: form.store,
      date: form.date,
      total: form.total,
      category: form.category,
      items: form.items,
      description: form.description,
      imageUrl: form.imageUrl,
      storagePath: form.storagePath,
    };
    if (editingId) {
      dbService.set("receipts", editingId, entry).then(() => {
        setOpen(false); setStatus("saved");
      }).catch(() => setStatus("error"));
    } else {
      dbService.add("receipts", entry).then(() => {
        setOpen(false); setStatus("saved");
      }).catch(() => setStatus("error"));
    }
  }, [form, editingId, setStatus]);

  const handleEdit = (r: AppReceipt) => {
    setForm({
      store: r.store, date: r.date, total: r.total, category: r.category,
      items: r.items, description: r.description || "", imageUrl: r.imageUrl || "", storagePath: r.storagePath || ""
    });
    setSelectedFile(null);
    setPreview(r.imageUrl || null);
    setEditingId(r.id);
    setOpen(true);
  };

  const handleDelete = (id: string) => {
    if (!confirm("Na pewno usunąć paragon?")) return;
    dbService.remove("receipts", id).then(() => setStatus("saved")).catch(() => setStatus("error"));
  };

  const filtered = receipts.data.filter((r) =>
    r.store.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-head font-black text-2xl text-[#5B2C8E]">Paragony i faktury</h2>
          <p className="text-[#8E6BC2] text-sm">Skanuj paragony, rozpoznawaj dane OCR</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#FFD599] shadow-[0_4px_0_#FFD599] text-xs font-head">
          <span className={`w-2 h-2 rounded-full ${online ? "bg-[#22C55E]" : "bg-[#EF4444]"}`}></span>
          <span>{online ? "Połączono z Firebase" : "Brak połączenia"}</span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border-2 border-[#FFD599] shadow-[0_6px_0_#FFD599] overflow-hidden">
        <div className="p-4 border-b border-[#FFD599] flex flex-col lg:flex-row gap-4 items-end">
          <Button variant="primary" onClick={() => { setForm({store:"",date:"",total:0,category:"Inne",items:"",description:"",imageUrl:"",storagePath:""}); setSelectedFile(null); setPreview(null); setEditingId(null); setOcrText(""); setOpen(true); }}>
            <span className="mr-2">+</span> Dodaj paragon
          </Button>
          <Button variant="outline" onClick={() => document.getElementById("receiptFileInput")?.click()} disabled={!online}>
            <span className="mr-2">📷</span> Skanuj paragon / fakturę
          </Button>
          <input
            id="receiptFileInput"
            type="file"
            accept="image/*,application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFileSelect(f);
            }}
          />
        </div>
        <div className="p-4">
          <Input
            label="Szukaj paragonów"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Szukaj po sklepie…"
            className="mb-4"
          />
          {selectedFile && (
            <div className="mb-4 p-3 rounded-xl border-2 border-[#FFD599] bg-[#FFF8E1] flex items-center gap-3">
              {preview ? <img src={preview} alt="Podgląd" className="w-16 h-16 object-cover rounded-lg border border-[#FFD599]" /> : <div className="w-16 h-16 rounded-lg border-2 border-dashed border-[#FFD599] flex items-center justify-center text-[#8E6BC2]">📄</div>}
              <div className="flex-1">
                <div className="text-sm font-head text-[#5B2C8E]">{selectedFile.name}</div>
                <div className="text-xs text-[#8E6BC2]">{((selectedFile.size / 1024).toFixed(1))} kB</div>
              </div>
              <button onClick={() => { setSelectedFile(null); setPreview(null); }} className="text-[#EF4444] hover:text-[#DC2626]">×</button>
            </div>
          )}
          <button
            onClick={runOcr}
            disabled={ocrLoading || !selectedFile || !online}
            className="w-full py-2 rounded-lg border-2 border-[#FFD599] bg-gradient-to-r from-[#FFD93D] to-[#FFE3B3] text-[#4A2270] font-head font-bold hover:shadow-[0_4px_0_#FFD599] transition-all disabled:opacity-50"
          >
            {ocrLoading ? "Rozpoznawanie OCR (pol)…" : "Skanuj OCR (polski)"}
          </button>
          {ocrText && (
            <div className="mt-3 p-3 rounded-xl bg-[#FFF8E1] border border-[#FFD599] text-xs text-[#8E6BC2] max-h-48 overflow-y-auto">
              <div className="font-head font-bold text-[#5B2C8E] mb-1 uppercase">Wynik OCR:</div>
              {ocrText}
            </div>
          )}
        </div>
      </div>

      <div className="p-4">
        {filtered.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((r) => (
              <div key={r.id} className="bg-white rounded-xl border border-[#FFD599] shadow-[0_4px_0_#FFD599] p-4 overflow-hidden">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-[#5B2C8E] font-head font-bold text-sm">{r.store}</div>
                  <Badge variant="default">{r.category}</Badge>
                </div>
                <div className="text-[#4A2270] font-head font-bold text-lg mb-1">{formatPLN(r.total)}</div>
                <div className="text-xs text-[#8E6BC2] font-head mb-2">{formatDatePL(r.date)}</div>
                {r.imageUrl && (
                  <img src={r.imageUrl} alt="Paragon" className="w-full h-24 object-cover rounded-lg border border-[#FFD599] mb-3 cursor-pointer" onClick={() => window.open(r.imageUrl, "_blank")} />
                )}
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => handleEdit(r)}>Edytuj</Button>
                  <Button variant="danger" size="sm" onClick={() => handleDelete(r.id)}>Usuń</Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <div className="w-16 h-16 rounded-2xl bg-[#FFF8E1] flex items-center justify-center mx-auto mb-4 text-[#8E6BC2]">🧾</div>
            <h3 className="font-head font-bold text-[#5B2C8E] text-lg mb-2">Brak paragonów</h3>
            <p className="text-[#8E6BC2] text-sm max-w-xs mx-auto">Dodaj pierwszy paragon lub fakturę.</p>
          </div>
        )}
      </div>

      <Modal isOpen={open} onClose={() => setOpen(false)} title={editingId ? "Edytuj paragon" : "Nowy paragon"}>
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Sklep" value={form.store} onChange={(e) => setForm({...form, store: e.target.value})} />
            <Input label="Data" type="date" value={form.date} onChange={(e) => setForm({...form, date: e.target.value})} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Suma (PLN)" type="number" value={form.total} onChange={(e) => setForm({...form, total: parseFloat(e.target.value) || 0})} />
            <select value={form.category} onChange={(e) => setForm({...form, category: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border-2 border-[#FFD599] bg-[#FFF8E1] text-[#5B2C8E] text-sm font-head">
              {CATEGORIES.map((c) => (<option key={c} value={c}>{c}</option>))}
            </select>
          </div>
          <Input label="Produkty (tekst/JSON)" value={form.items} onChange={(e) => setForm({...form, items: e.target.value})} rows={3} />
          <Input label="Opis" value={form.description} onChange={(e) => setForm({...form, description: e.target.value})} />
          <div className="pt-2">
            <FileUpload
              accept="image/*,application/pdf"
              onSelect={handleFileSelect}
              onRemove={() => { setSelectedFile(null); setPreview(null); setForm({...form, imageUrl: "", storagePath: ""}); }}
              selectedFile={selectedFile}
              label="Zdjęcie paragonu"
              capture
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave} disabled={!online}>{editingId ? "Zapisz zmiany" : "Zapisz paragon"}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

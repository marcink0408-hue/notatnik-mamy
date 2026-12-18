import { useState, useCallback, useRef, useEffect } from "react";
import { useRealtime } from "@/hooks/useRealtime";
import { dbService, type AppReceipt, type AppDocument } from "@/services/database";
import { formatPLN, formatDatePL } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FileUpload } from "@/components/ui/FileUpload";
import { recognizeImage, parseReceipt } from "@/services/ocr";
import { FileText, Receipt, Plus, AlertCircle } from "lucide-react";

const RECEIPT_CATEGORIES = ["Żywność", "Chemia i kosmetyki", "Dom i wyposażenie", "Rachunki i media", "Transport", "Zdrowie", "Dzieci i rodzina", "Ubrania", "Rozrywka", "Inne"];
const DOCUMENT_TYPES = ["Zakup i gwarancja", "Sprzęt AGD", "Sprzęt RTV", "Dokumenty domowe", "Dokumenty samochodowe", "Dokumenty rodzinne", "Dokumenty medyczne", "Umowy", "Inne"];

export default function Receipts() {
  const receipts = useRealtime<AppReceipt>("receipts");
  const documents = useRealtime<AppDocument>("documents");
  const [tab, setTab] = useState<"receipts" | "documents">("receipts");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editType, setEditType] = useState<"receipt" | "document">("receipt");
  const [form, setForm] = useState({ store: "", date: "", total: 0, category: "Inne", items: "", description: "", imageUrl: "", name: "", type: "Inne", warrantyEnd: "", amount: 0, fileId: "", fileName: "", fileType: "", fileSize: 0 });
  const [preparedFile, setPreparedFile] = useState<{ file: File; dataUrl: string } | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrText, setOcrText] = useState("");
  const [ocrWarnings, setOcrWarnings] = useState<string[]>([]);
  const [ocrChecks, setOcrChecks] = useState<Array<{ ok: boolean; message: string }>>([]);
  const [cameraHint, setCameraHint] = useState<string | null>(null);

  useEffect(() => {
    const hash = window.location.hash;
    const qm = hash.indexOf("?");
    const params = qm >= 0 ? new URLSearchParams(hash.slice(qm + 1)) : new URLSearchParams();
    setTab(params.get("tab") === "documents" ? "documents" : "receipts");
  }, []);

  useEffect(() => {
    navigator.mediaDevices?.enumerateDevices().then((devs) => {
      const hasVideo = devs.some((d) => d.kind === "videoinput");
      setCameraHint(hasVideo ? "Aparat dostępny – zrób zdjęcie paragonu telefonem lub wybierz plik z dysku." : "Aparat niedostępny – wybierz zdjęcie paragonu z dysku.");
    }).catch(() => setCameraHint("Wybierz zdjęcie paragonu z dysku."));
  }, []);

  const itemsToText = useCallback((items: { name: string; quantity?: number; unitPrice?: number; lineTotal?: number }[]) => {
    if (!items?.length) return "";
    return items.map((it) => `- ${it.name} ${it.quantity ?? ""} × ${it.unitPrice ?? ""} = ${it.lineTotal ?? ""} zł`).join("\n");
  }, []);

  const runOcr = useCallback(async () => {
    const target = (preparedFile?.file || selectedFile);
    if (!target) return;
    if (!target.type.startsWith("image/")) {
      alert("OCR działa na obrazkach (JPG, PNG, WEBP).");
      return;
    }
    setOcrLoading(true);
    setOcrWarnings([]);
    setOcrChecks([]);
    try {
      const result = await recognizeImage(target, { lang: "pol" });
      setOcrText(result.text);
      extractOcrData(result.text);
    } catch (err) {
      alert("Błąd OCR: " + (err as Error).message);
    } finally {
      setOcrLoading(false);
    }
  }, [preparedFile, selectedFile]);

  const extractOcrData = useCallback((text: string) => {
    if (editType !== "receipt") return;

    const parsed = parseReceipt(text);
    if (parsed.store) setForm(prev => ({ ...prev, store: parsed.store }));
    if (parsed.date) setForm(prev => ({ ...prev, date: parsed.date }));
    if (parsed.time) setForm(prev => ({ ...prev, date: (prev.date || "") + (prev.date ? " " : "") + parsed.time }));
    if (parsed.total != null) setForm(prev => ({ ...prev, total: parsed.total }));
    if (parsed.items.length) setForm(prev => ({ ...prev, items: itemsToText(parsed.items) }));

    const details: string[] = [];
    if (parsed.nip) details.push("NIP: " + parsed.nip);
    if (parsed.documentNumber) details.push("Numer dokumentu: " + parsed.documentNumber);
    if (parsed.address) details.push("Adres: " + parsed.address);
    if (parsed.paymentMethod) details.push("Płatność: " + parsed.paymentMethod);
    if (details.length) setForm(prev => ({ ...prev, description: details.join(" · ") }));

    setOcrWarnings(parsed.needsReview);
    setOcrChecks(parsed.checks);
  }, [editType, itemsToText]);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const receiptFileInputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const handleFilePrepared = useCallback((file: File, dataUrl: string | null, source: "attach" | "scan" = "attach") => {
    if (dataUrl) {
      setPreparedFile({ file, dataUrl });
      setSelectedFile(file);
      setPreview(dataUrl);
      if (source === "scan") {
        runOcr();
      }
    } else {
      setPreparedFile(null);
    }
  }, [runOcr]);
  const handleSave = useCallback(async () => {
    const missing: string[] = [];
    if (editType === "receipt") {
      if (!form.store) missing.push("sklep");
      if (!form.date) missing.push("datę");
    } else {
      if (!form.name) missing.push("nazwę dokumentu");
      if (!form.date) missing.push("datę");
    }
    if (missing.length) {
      alert("Uzupełnij wymagane pola: " + missing.join(", ") + ".");
      return;
    }

    let fileId = form.fileId;
    if (preparedFile && !fileId) {
      try {
        const newFileId = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
        await dbService.setFile(newFileId, preparedFile.file.name, preparedFile.file.type, preparedFile.file.size, preparedFile.dataUrl);
        fileId = newFileId;
      } catch (err) {
        alert("Nie udało się załączyć pliku, ale rekord zostanie zapisany bez załącznika: " + (err as Error).message);
      }
    }

    const base = {
      fileId,
      fileName: preparedFile?.file.name || form.fileName,
      fileType: preparedFile?.file.type || form.fileType,
      fileSize: preparedFile?.file.size || form.fileSize,
    };

    if (editType === "receipt") {
      const entry = {
        store: form.store,
        date: form.date,
        total: form.total,
        category: form.category,
        items: form.items,
        description: form.description,
        imageUrl: form.imageUrl,
        ...base,
      };
      if (editingId) {
        dbService.set("receipts", editingId, entry).then(() => setOpen(false)).catch(() => {});
      } else {
        dbService.add("receipts", entry).then(() => setOpen(false)).catch(() => {});
      }
    } else {
      const entry = {
        name: form.name,
        type: form.type,
        date: form.date,
        amount: form.amount,
        category: form.category,
        warrantyEnd: form.warrantyEnd,
        description: form.description,
        ...base,
      };
      if (editingId) {
        dbService.set("documents", editingId, entry).then(() => setOpen(false)).catch(() => {});
      } else {
        dbService.add("documents", entry).then(() => setOpen(false)).catch(() => {});
      }
    }
  }, [form, editingId, editType, preparedFile]);

  const handleEdit = (item: any, type: "receipt" | "document") => {
    setEditType(type);
    setEditingId(item.id);
    setOpen(true);
    if (type === "receipt") {
      setForm({ store: item.store, date: item.date, total: item.total, category: item.category, items: item.items, description: item.description || "", imageUrl: item.imageUrl || "", name: "", type: "", warrantyEnd: "", amount: item.total || 0, fileId: item.fileId || "", fileName: item.fileName || "", fileType: item.fileType || "", fileSize: item.fileSize || 0 });
    } else {
      setForm({ name: item.name, type: item.type, date: item.date || "", warrantyEnd: item.warrantyEnd || "", description: item.description || "", imageUrl: item.fileUrl || "", store: "", total: 0, category: "Inne", items: "", amount: item.amount || 0, fileId: item.fileId || "", fileName: item.fileName || "", fileType: item.fileType || "", fileSize: item.fileSize || 0 });
    }
    setSelectedFile(null);
    setPreview(item.imageUrl || item.fileUrl || null);
    setPreparedFile(null);
  };

  const handleDelete = (id: string, type: "receipts" | "documents") => {
    if (!confirm("Na pewno usunąć?")) return;
    dbService.remove(type, id).catch(() => {});
  };

  const activeData = tab === "receipts" ? receipts.data : documents.data;
  const filtered = activeData.filter((item: any) => {
    const searchText = tab === "receipts" ? item.store : item.name;
    return searchText.toLowerCase().includes(search.toLowerCase());
  });
  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Paragony i dokumenty</h2>
          <p className="text-[#8a8a8a] text-sm">Skanuj paragony, przechowuj dokumenty, OCR po polsku</p>
        </div>
        <div className="flex gap-2">
          <Button variant={tab === "receipts" ? "primary" : "ghost"} onClick={() => setTab("receipts")}>
            <FileText size={18} /> Paragony
          </Button>
          <Button variant={tab === "documents" ? "primary" : "ghost"} onClick={() => setTab("documents")}>
            <Receipt size={18} /> Dokumenty
          </Button>
        </div>
      </div>

      <Card>
        <div className="p-4">
          <div className="flex flex-col lg:flex-row gap-4 items-end mb-6">
            <Button variant="primary" onClick={() => {
              setForm({ store: "", date: "", total: 0, category: "Inne", items: "", description: "", imageUrl: "", name: "", type: "Inne", warrantyEnd: "", amount: 0, fileId: "", fileName: "", fileType: "", fileSize: 0 });
              setEditType(tab === "receipts" ? "receipt" : "document");
              setEditingId(null);
              setSelectedFile(null);
              setPreview(null);
              setPreparedFile(null);
              setOcrText("");
              setOcrWarnings([]);
              setOcrChecks([]);
              setOpen(true);
            }}>
              <Plus size={20} /> Dodaj {tab === "receipts" ? "paragon" : "dokument"}
            </Button>
            {tab === "receipts" && (
              <>
                <Button variant="outline" onClick={(e) => { e.preventDefault(); e.stopPropagation(); receiptFileInputRef.current?.click(); }} disabled={ocrLoading}>
                  <span className="mr-2">📷</span> Skanuj paragon
                </Button>
                {cameraHint && <span className="text-[11px] text-[#8a8a8a] mt-1 block">{cameraHint}</span>}
              </>
            )}
          </div>

          <Input label="Szukaj" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tab === "receipts" ? "Szukaj po sklepie…" : "Szukaj po nazwie…"} className="mb-4" />

          {selectedFile && (
            <div className="mb-4 p-3 rounded-xl border-2 border-[#2a2a2a] bg-[#1e1e1e] flex items-center gap-3">
              {preview ? <img src={preview} alt="Podgląd" className="w-16 h-16 object-cover rounded-lg border border-[#2a2a2a]" /> : <div className="w-16 h-16 rounded-lg border-2 border-dashed border-[#2a2a2a] flex items-center justify-center text-[#8a8a8a]">📄</div>}
              <div className="flex-1">
                <div className="text-sm font-bold text-[#eaeaea]">{selectedFile.name}</div>
                <div className="text-xs text-[#8a8a8a]">{((selectedFile.size / 1024).toFixed(1))} kB</div>
              </div>
              <button onClick={() => { setSelectedFile(null); setPreview(null); setPreparedFile(null); }} className="text-[#ef4444] hover:text-white">×</button>
            </div>
          )}

          {preparedFile && !selectedFile && (
            <div className="mb-4 p-3 rounded-xl border-2 border-[#2a2a2a] bg-[#1e1e1e] flex items-center gap-3">
              <div className="w-16 h-16 rounded-lg border-2 border-dashed border-[#2a2a2a] flex items-center justify-center text-[#8a8a8a]">📄</div>
              <div className="flex-1">
                <div className="text-sm font-bold text-[#eaeaea]">{preparedFile.file.name}</div>
                <div className="text-xs text-[#8a8a8a]">{((preparedFile.file.size / 1024).toFixed(1))} kB</div>
              </div>
              <button onClick={() => setPreparedFile(null)} className="text-[#ef4444] hover:text-white">×</button>
            </div>
          )}
          {tab === "receipts" && (
            <div className="mb-4">
              <>
                <button onClick={runOcr} disabled={ocrLoading || (!selectedFile && !preparedFile)} className="w-full py-3 rounded-xl border-2 border-[#e61e1e] bg-gradient-to-r from-[#e61e1e]/10 to-[#b91515]/10 text-[#e61e1e] font-bold hover:bg-[#e61e1e]/20 transition-all disabled:opacity-50">
                  {ocrLoading ? "Rozpoznawanie OCR (polski)…" : "Skanuj OCR (polski)"}
                </button>
                {ocrText && (
                  <div className="mt-3 p-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-xs text-[#8a8a8a] max-h-64 overflow-y-auto">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-[#e61e1e] uppercase">Wynik OCR:</span>
                      {ocrChecks.length > 0 && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded border">
                          {ocrChecks.every(c => c.ok) ? "✓ suma zgodna" : "⚠ sprawdź sumy"}
                        </span>
                      )}
                    </div>
                    <div className="break-all mb-2">{ocrText}</div>
                    {ocrWarnings.length > 0 && (
                      <div className="mt-1 text-xs text-[#f59e0b]">
                        <AlertCircle size={12} className="mr-1 inline" /> Do sprawdzenia: {ocrWarnings.join(", ")}.
                      </div>
                    )}
                    <div className="mt-2 text-xs text-[#8a8a8a]">Sprawdź i popraw rozpoznane dane w polach formularza przed zapisaniem.</div>
                  </div>
                )}
              </>
            </div>
          )}

          {filtered.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((item: any) => (
                <div key={item.id} className="bg-[#141414] rounded-xl border border-[#2a2a2a] p-4 overflow-hidden">
                  <div className="flex items-center justify-between mb-3">
                    <div className="font-bold text-[#eaeaea] text-sm">{tab === "receipts" ? item.store : item.name}</div>
                    <Badge variant={tab === "receipts" ? "expense" : "document"}>{tab === "receipts" ? item.category : item.type}</Badge>
                  </div>
                  <div className="text-[#e61e1e] font-bold text-lg mb-1">{tab === "receipts" ? formatPLN(item.total) : formatDatePL(item.date)}</div>
                  <div className="text-xs text-[#8a8a8a] font-bold mb-2">{tab === "receipts" ? formatDatePL(item.date) : item.type}</div>
                  {(item.imageUrl || item.fileUrl || item.fileId) && (
                    <div className="mb-3">
                      {item.fileId && (
                        <button onClick={() => dbService.getFile(item.fileId).then(f => { if (f) window.open(f.dataUrl, "_blank"); })} className="text-[#e61e1e] text-xs underline">Otwórz załącznik</button>
                      )}
                      {(item.imageUrl || item.fileUrl) && (
                        <img src={item.imageUrl || item.fileUrl} alt="Podgląd" className="w-full h-24 object-cover rounded-lg border border-[#2a2a2a] mt-1 cursor-pointer" onClick={() => window.open(item.imageUrl || item.fileUrl, "_blank")} />
                      )}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" onClick={() => handleEdit(item, tab === "receipts" ? "receipt" : "document")}>Edytuj</Button>
                    <Button variant="danger" size="sm" onClick={() => handleDelete(item.id, tab === "receipts" ? "receipts" : "documents")}>Usuń</Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={tab === "receipts" ? <FileText size={32} strokeWidth={2} /> : <Receipt size={32} strokeWidth={2} />} title={"Brak " + (tab === "receipts" ? "paragonów" : "dokumentów")} description={"Dodaj pierwszy " + (tab === "receipts" ? "paragon" : "dokument") + "."} />
          )}
        </div>
      </Card>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={editingId ? "Edytuj" : "Nowy"}>
        <div className="space-y-4">
          {tab === "receipts" ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input label="Sklep" value={form.store} onChange={(e) => setForm({ ...form, store: e.target.value })} />
                <Input label="Data" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input label="Suma (PLN)" type="number" value={form.total} onChange={(e) => setForm({ ...form, total: parseFloat(e.target.value) || 0 })} />
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
                  {RECEIPT_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <Input label="Produkty (tekst/JSON)" value={form.items} onChange={(e) => setForm({ ...form, items: e.target.value })} rows={3} />
              <Input label="Opis" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </>
          ) : (
            <>
              <Input label="Nazwa dokumentu" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
                  {DOCUMENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <Input label="Data wystawienia" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                <Input label="Kwota (PLN)" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: parseFloat(e.target.value) || 0 })} />
              </div>
              <Input label="Opis" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} />
            </>
          )}
          <div className="pt-2">
            <FileUpload accept="image/*,application/pdf" label="Załącz plik" capture onFilePrepared={handleFilePrepared} inputRef={receiptFileInputRef} selectedFile={preparedFile ? preparedFile.file : null} onRemove={() => { setPreparedFile(null); setSelectedFile(null); setPreview(null); setForm({ ...form, fileId: "", fileName: "", fileType: "", fileSize: 0 }); }} />
          </div>
          {preparedFile && (
            <div className="mt-2 p-2 rounded-lg border border-[#2a2a2a] bg-[#1e1e1e] text-xs text-[#8a8a8a]">
              {preparedFile.file.name} ({(preparedFile.file.size / 1024).toFixed(1)} kB) gotowy do przesłania
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave}>{editingId ? "Zapisz zmiany" : "Zapisz"}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

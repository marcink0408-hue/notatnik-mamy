import { useState, useCallback } from "react";
import { useRealtime } from "../../hooks/useRealtime";
import { useSyncStatus } from "../../hooks/useSyncStatus";
import { dbService, type AppDocument } from "../../services/database";
import { formatDatePL } from "../../utils/format";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import FileUpload from "../../components/ui/FileUpload";
import Modal from "../../components/ui/Modal";
import Badge from "../../components/ui/Badge";

const TYPES = ["Zakup i gwarancja", "Sprzęt AGD", "Sprzęt RTV", "Dokumenty domowe", "Dokumenty samochodowe", "Dokumenty rodzinne", "Dokumenty medyczne", "Umowy", "Inne"];

export default function DocumentsPage({ user }: { user: any }) {
  const { setStatus, online } = useSyncStatus();
  const documents = useRealtime<AppDocument>("documents");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", type: "Inne", date: "", warrantyEnd: "", description: "", fileUrl: "", storagePath: "" });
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
    if (!form.name || !form.date) return alert("Wypełnij nazwę i datę");
    const entry = {
      name: form.name,
      type: form.type,
      date: form.date,
      warrantyEnd: form.warrantyEnd,
      description: form.description,
      fileUrl: form.fileUrl,
      storagePath: form.storagePath,
    };
    if (editingId) {
      dbService.set("documents", editingId, entry).then(() => { setOpen(false); setStatus("saved"); }).catch(() => setStatus("error"));
    } else {
      dbService.add("documents", entry).then(() => { setOpen(false); setStatus("saved"); }).catch(() => setStatus("error"));
    }
  }, [form, editingId, setStatus]);

  const handleEdit = (d: AppDocument) => {
    setForm({ name: d.name, type: d.type, date: d.date, warrantyEnd: d.warrantyEnd || "", description: d.description || "", fileUrl: d.fileUrl || "", storagePath: d.storagePath || "" });
    setSelectedFile(null);
    setPreview(d.fileUrl || null);
    setEditingId(d.id);
    setOpen(true);
  };

  const handleDelete = (id: string) => {
    if (!confirm("Na pewno usunąć dokument?")) return;
    dbService.remove("documents", id).then(() => setStatus("saved")).catch(() => setStatus("error"));
  };

  const filtered = documents.data.filter((d) =>
    d.name.toLowerCase().includes(search.toLowerCase()) &&
    (!filter || d.type === filter)
  );

  const expiringSoon = documents.data.filter((d) =>
    d.warrantyEnd && new Date(d.warrantyEnd) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-head font-black text-2xl text-[#5B2C8E]">Dokumenty</h2>
          <p className="text-[#8E6BC2] text-sm">Archiwum dokumentów rodzinnych i gwarancji</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#FFD599] shadow-[0_4px_0_#FFD599] text-xs font-head">
          <span className={`w-2 h-2 rounded-full ${online ? "bg-[#22C55E]" : "bg-[#EF4444]"}`}></span>
          <span>{expiringSoon > 0 ? <span className="text-[#EF4444] font-bold">{expiringSoon} gwarancja(e) kończą się wkrótce</span> : "Wszystkie gwarancje aktualne"}</span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border-2 border-[#FFD599] shadow-[0_6px_0_#FFD599] overflow-hidden">
        <div className="p-4 border-b border-[#FFD599]">
          <Button variant="primary" onClick={() => { setForm({name:"",type:"Inne",date:"",warrantyEnd:"",description:"",fileUrl:"",storagePath:""}); setSelectedFile(null); setPreview(null); setEditingId(null); setOpen(true); }}>
            + Dodaj dokument
          </Button>
        </div>
        <div className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
            <Input label="Szukaj" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nazwa lub opis…" />
            <select value={filter} onChange={(e) => setFilter(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border-2 border-[#FFD599] bg-[#FFF8E1] text-[#5B2C8E] text-sm font-head">
              <option value="">Wszystkie kategorie</option>
              {TYPES.map((t) => (<option key={t} value={t}>{t}</option>))}
            </select>
          </div>
          {filtered.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((d) => (
                <div key={d.id} className="bg-white rounded-xl border border-[#FFD599] shadow-[0_4px_0_#FFD599] p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="font-head font-bold text-[#5B2C8E] text-sm">{d.name}</div>
                    <Badge variant="document">{d.type}</Badge>
                  </div>
                  <div className="text-xs text-[#8E6BC2] font-head mb-1">Wystawiono: {formatDatePL(d.date)}</div>
                  {d.warrantyEnd && (
                    <div className={`text-xs font-head mb-2 ${new Date(d.warrantyEnd) < new Date(Date.now() + 30*24*60*60*1000) ? "text-[#EF4444]" : "text-[#065F46]"}`}>
                      Gwarancja do: {formatDatePL(d.warrantyEnd)}
                    </div>
                  )}
                  {d.description && <div className="text-xs text-[#5B2C8E] mb-3">{d.description}</div>}
                  {d.fileUrl && (
                    <div className="mb-3">
                      <img src={d.fileUrl} alt="Dokument" className="w-full h-24 object-cover rounded-lg border border-[#FFD599] cursor-pointer" onClick={() => window.open(d.fileUrl, "_blank")} />
                    </div>
                  )}
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" onClick={() => handleEdit(d)}>Edytuj</Button>
                    <Button variant="danger" size="sm" onClick={() => handleDelete(d.id)}>Usuń</Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="w-16 h-16 rounded-2xl bg-[#FFF8E1] flex items-center justify-center mx-auto mb-4 text-[#8E6BC2]">📁</div>
              <h3 className="font-head font-bold text-[#5B2C8E] text-lg mb-2">Brak dokumentów</h3>
              <p className="text-[#8E6BC2] text-sm max-w-xs mx-auto">Dodaj pierwszy dokument rodzinny.</p>
            </div>
          )}
        </div>
      </div>

      <Modal isOpen={open} onClose={() => setOpen(false)} title={editingId ? "Edytuj dokument" : "Nowy dokument"}>
        <div className="space-y-4">
          <Input label="Nazwa dokumentu" value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <select value={form.type} onChange={(e) => setForm({...form, type: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border-2 border-[#FFD599] bg-[#FFF8E1] text-[#5B2C8E] text-sm font-head">
              {TYPES.map((t) => (<option key={t} value={t}>{t}</option>))}
            </select>
            <Input label="Data wystawienia" type="date" value={form.date} onChange={(e) => setForm({...form, date: e.target.value})} />
            <Input label="Koniec gwarancji" type="date" value={form.warrantyEnd} onChange={(e) => setForm({...form, warrantyEnd: e.target.value})} />
          </div>
          <Input label="Opis" value={form.description} onChange={(e) => setForm({...form, description: e.target.value})} rows={3} />
          <div className="pt-2">
            <FileUpload
              accept=".pdf,.jpg,.jpeg,.png"
              onSelect={handleFileSelect}
              onRemove={() => { setSelectedFile(null); setPreview(null); setForm({...form, fileUrl: "", storagePath: ""}); }}
              selectedFile={selectedFile}
              label="Załącz plik dokumentu"
            />
          </div>
          {selectedFile && preview && (
            <div className="mt-3">
              <img src={preview} alt="Podgląd" className="w-32 h-32 object-cover rounded-lg border border-[#FFD599]" />
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave} disabled={!online}>{editingId ? "Zapisz zmiany" : "Zapisz dokument"}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

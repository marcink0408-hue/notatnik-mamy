// Notatnik Mamy – Archiwum (pages/Archive.tsx).
// Odczytuje dane wyłącznie ze wspólnego magazynu (useStore / @/lib/store).
// Lista wszystkich dokumentów z filtrami: rok, miesiąc, sprzedawca, rodzaj, kategoria, status.

import { useState, useMemo, useCallback } from "react";
import { useStore } from "@/lib/store";
import { formatPLN, formatDatePL } from "@/utils/format";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { DeleteConfirm } from "@/components/ui/DeleteConfirm";
import { ChangeLogView } from "@/components/ui/ChangeLogView";
import { FileText as FileTextIcon } from "lucide-react";
import type { Document } from "@/lib/types";

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  "Paragon sklepowy": "Paragon sklepowy",
  "Faktura/rachunek": "Faktura/rachunek",
  "Pasek wypłaty": "Pasek wypłaty",
  "Gwarancja/dowód zakupu": "Gwarancja/dowód zakupu",
  Umowa: "Umowa",
  "Kredyt/harmonogram rat": "Kredyt/harmonogram rat",
  "Zakup internetowy": "Zakup internetowy",
};

export default function Archive() {
  const { data, remove, update } = useStore();
  const documents = data.documents || [];

  const [search, setSearch] = useState("");
  const [rokFilter, setRokFilter] = useState("");
  const [miesiacFilter, setMiesiacFilter] = useState("");
  const [sprzedawcaFilter, setSprzedawcaFilter] = useState("");
  const [typFilter, setTypFilter] = useState("");
  const [kategoriaFilter, setKategoriaFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [openDocId, setOpenDocId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ nazwaPliku: "", typ: "Paragon sklepowy", sprzedawca: "", kategoria: "", rok: "", miesiac: "", polaRozpoznane: "{}" });
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteName, setDeleteName] = useState("");
  const [logId, setLogId] = useState<string | null>(null);

  const lata = useMemo(() => {
    const lataSet = new Set<number>();
    documents.forEach((d) => lataSet.add(d.rok));
    return Array.from(lataSet).sort((a, b) => b - a);
  }, [documents]);

  const sprzedawcy = useMemo(() => {
    const s = new Set<string>();
    documents.forEach((d) => { if (d.sprzedawca) s.add(d.sprzedawca); });
    return Array.from(s).sort();
  }, [documents]);

  const kategorie = useMemo(() => {
    const k = new Set<string>();
    documents.forEach((d) => { if (d.kategoria) k.add(d.kategoria); });
    return Array.from(k).sort();
  }, [documents]);

  const typy = ["Paragon sklepowy", "Faktura/rachunek", "Pasek wypłaty", "Gwarancja/dowód zakupu", "Umowa", "Kredyt/harmonogram rat", "Zakup internetowy"];

  const filtered = useMemo(() => {
    return documents.filter((d) => {
      const matchSearch = search
        ? (d.nazwaPliku || "").toLowerCase().includes(search.toLowerCase()) ||
          (d.sprzedawca || "").toLowerCase().includes(search.toLowerCase()) ||
          (d.kategoria || "").toLowerCase().includes(search.toLowerCase())
        : true;
      const matchRok = rokFilter ? d.rok === parseInt(rokFilter, 10) : true;
      const matchMiesiac = miesiacFilter ? d.miesiąc === parseInt(miesiacFilter, 10) : true;
      const matchSprzedawca = sprzedawcaFilter ? d.sprzedawca === sprzedawcaFilter : true;
      const matchTyp = typFilter ? d.typ === typFilter : true;
      const matchKategoria = kategoriaFilter ? d.kategoria === kategoriaFilter : true;
      const matchStatus = statusFilter ? (d.status as any) === statusFilter : true;
      return matchSearch && matchRok && matchMiesiac && matchSprzedawca && matchTyp && matchKategoria && matchStatus;
    }).sort((a, b) => {
      const da = `${a.rok}-${String(a.miesiąc).padStart(2, "0")}-01`;
      const db = `${b.rok}-${String(b.miesiąc).padStart(2, "0")}-01`;
      return db.localeCompare(da);
    });
  }, [documents, search, rokFilter, miesiacFilter, sprzedawcaFilter, typFilter, kategoriaFilter, statusFilter]);

  const handleOpenDoc = (id: string) => {
    const d = documents.find((item) => item.id === id);
    if (!d) return;
    setEditForm({
      nazwaPliku: d.nazwaPliku || "",
      typ: d.typ || "Paragon sklepowy",
      sprzedawca: d.sprzedawca || "",
      kategoria: d.kategoria || "",
      rok: String(d.rok || ""),
      miesiac: String(d.miesiąc || ""),
      polaRozpoznane: JSON.stringify(d.polaRozpoznane || {}, null, 2),
    });
    setOpenDocId(id);
  };

  const handleSaveDocument = async () => {
    if (!openDocId || savingEdit) return;
    let polaRozpoznane: Record<string, any>;
    try {
      polaRozpoznane = JSON.parse(editForm.polaRozpoznane || "{}");
      if (!polaRozpoznane || typeof polaRozpoznane !== "object" || Array.isArray(polaRozpoznane)) throw new Error("Nieprawidłowy format");
    } catch {
      window.alert("Pole danych rozpoznanych musi zawierać poprawny obiekt JSON. Popraw składnię przed zapisem.");
      return;
    }
    const rok = Number(editForm.rok);
    const miesiąc = Number(editForm.miesiac);
    if (!editForm.nazwaPliku.trim() || !Number.isInteger(rok) || rok < 1900 || !Number.isInteger(miesiąc) || miesiąc < 1 || miesiąc > 12) {
      window.alert("Uzupełnij nazwę dokumentu oraz prawidłowy rok i miesiąc.");
      return;
    }
    setSavingEdit(true);
    try {
      await update("documents", openDocId, {
        nazwaPliku: editForm.nazwaPliku.trim(),
        typ: editForm.typ as Document["typ"],
        sprzedawca: editForm.sprzedawca.trim(),
        kategoria: editForm.kategoria.trim(),
        rok,
        miesiąc,
        polaRozpoznane,
      } as Partial<Document>);
      setOpenDocId(null);
    } catch (error: any) {
      window.alert(error?.message || "Nie udało się zapisać zmian dokumentu.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCloseDoc = () => {
    setOpenDocId(null);
  };

  const handleDelete = (id: string, name: string) => {
    setDeleteId(id);
    setDeleteName(name);
    setOpenDocId(null);
  };

  const handleDeleteConfirmed = async (option: "detach" | "cascade" | "cancel") => {
    if (!deleteId) return;
    if (option === "cancel") {
      setDeleteId(null);
      return;
    }
    await remove("documents", deleteId);
    setDeleteId(null);
    setDeleteName("");
  };

  const handleShowLog = (id: string) => {
    setLogId(id);
  };

  const handleCloseLog = () => {
    setLogId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Archiwum dokumentów</h2>
          <p className="text-[#8a8a8a] text-sm">Wszystkie zapisane dokumenty z możliwością filtrowania</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#2a2a2a] bg-[#141414] text-xs font-bold">
          <span className="w-2 h-2 rounded-full bg-[#22c55e]"></span>
          <span>{filtered.length} z {documents.length} dokumentów</span>
        </div>
      </div>

      <Card>
        <div className="p-4">
          <div className="flex flex-wrap gap-3 mb-4">
            <input
              type="text"
              placeholder="Szukaj nazwy, sklepu, kategorii…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full md:w-48 px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]"
            />
            <select value={rokFilter} onChange={(e) => setRokFilter(e.target.value)} className="px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              <option value="">Wszystkie lata</option>
              {lata.map((r) => <option key={r} value={String(r)}>{r}</option>)}
            </select>
            <select value={miesiacFilter} onChange={(e) => setMiesiacFilter(e.target.value)} className="px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              <option value="">Wszystkie miesiące</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => (
                <option key={m} value={String(m)}>{String(m).padStart(2, "0")}</option>
              ))}
            </select>
            <select value={sprzedawcaFilter} onChange={(e) => setSprzedawcaFilter(e.target.value)} className="px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              <option value="">Wszyscy sprzedawcy</option>
              {sprzedawcy.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={typFilter} onChange={(e) => setTypFilter(e.target.value)} className="px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              <option value="">Wszystkie rodzaje</option>
              {typy.map((t) => <option key={t} value={t}>{DOCUMENT_TYPE_LABELS[t] || t}</option>)}
            </select>
            <select value={kategoriaFilter} onChange={(e) => setKategoriaFilter(e.target.value)} className="px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              <option value="">Wszystkie kategorie</option>
              {kategorie.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              <option value="">Wszystkie statusy</option>
              <option value="potwierdzony">Potwierdzony</option>
              <option value="do_uzupelnienia">Do uzupełnienia</option>
            </select>
          </div>
        </div>
      </Card>

      {filtered.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#1e1e1e]">
                <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Nazwa</th>
                <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Rodzaj</th>
                <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Sprzedawca</th>
                <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Data</th>
                <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kategoria</th>
                <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Status</th>
                <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Akcje</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => {
                const statusColor = d.status === "potwierdzony" ? "text-[#22c55e]" : "text-[#f59e0b]";
                return (
                  <tr key={d.id} className="border-b border-[#2a2a2a]/50 hover:bg-[#1e1e1e]/50 cursor-pointer" onClick={() => handleOpenDoc(d.id)}>
                    <td className="px-4 py-3 text-xs text-[#eaeaea] font-bold">{d.nazwaPliku}</td>
                    <td className="px-4 py-3 text-xs text-[#eaeaea]">{DOCUMENT_TYPE_LABELS[d.typ] || d.typ}</td>
                    <td className="px-4 py-3 text-xs text-[#eaeaea]">{d.sprzedawca || "-"}</td>
                    <td className="px-4 py-3 text-xs text-[#eaeaea]">{`${String(d.miesiąc).padStart(2, "0")}.${d.rok}`}</td>
                    <td className="px-4 py-3 text-xs text-[#eaeaea]">{d.kategoria || "-"}</td>
                    <td className="px-4 py-3 text-xs">
                      <span className={statusColor + " font-bold text-[10px] uppercase"}>
                        {d.status === "potwierdzony" ? "potwierdzony" : "do uzupełnienia"}
                      </span>
                    </td>
                    <td className="px-4 py-3"><div className="flex gap-1">
                      <button onClick={(ev) => { ev.stopPropagation(); handleOpenDoc(d.id); }} className="px-3 py-1.5 rounded-lg text-xs font-bold border border-[#2a2a2a] text-[#8a8a8a] hover:text-white hover:border-[#e61e1e]">Otwórz</button>
                      <button onClick={(ev) => { ev.stopPropagation(); handleDelete(d.id, d.nazwaPliku); }} className="px-3 py-1.5 rounded-lg text-xs font-bold border border-[#3a2a2a] text-[#ef4444] hover:bg-[#ef4444]/20">Usuń</button>
                    </div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState icon={<FileTextIcon size={32} strokeWidth={2} />} title="Brak dokumentów" description="Brak dokumentów spełniających wybrane filtry." />
      )}

      {openDocId && (
        <Modal isOpen={true} onClose={handleCloseDoc} title="Edytuj zapisany dokument">
          <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
            <p className="text-xs text-[#8a8a8a]">Edytujesz istniejący rekord. Zapis aktualizuje dokument w archiwum — nie tworzy drugiej kopii i nie uruchamia ponownie OCR.</p>
            <label className="block text-xs font-bold text-[#8a8a8a]">Nazwa dokumentu
              <input value={editForm.nazwaPliku} onChange={(e) => setEditForm({ ...editForm, nazwaPliku: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea]" />
            </label>
            <label className="block text-xs font-bold text-[#8a8a8a]">Rodzaj dokumentu
              <select value={editForm.typ} onChange={(e) => setEditForm({ ...editForm, typ: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea]">
                {typy.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="block text-xs font-bold text-[#8a8a8a]">Sprzedawca / kontrahent
                <input value={editForm.sprzedawca} onChange={(e) => setEditForm({ ...editForm, sprzedawca: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea]" />
              </label>
              <label className="block text-xs font-bold text-[#8a8a8a]">Kategoria
                <input value={editForm.kategoria} onChange={(e) => setEditForm({ ...editForm, kategoria: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea]" />
              </label>
              <label className="block text-xs font-bold text-[#8a8a8a]">Rok
                <input type="number" value={editForm.rok} onChange={(e) => setEditForm({ ...editForm, rok: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea]" />
              </label>
              <label className="block text-xs font-bold text-[#8a8a8a]">Miesiąc
                <input type="number" min="1" max="12" value={editForm.miesiac} onChange={(e) => setEditForm({ ...editForm, miesiac: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea]" />
              </label>
            </div>
            <label className="block text-xs font-bold text-[#8a8a8a]">Dane dokumentu (JSON — pola OCR, kwota, numer, pozycje)
              <textarea rows={12} spellCheck={false} value={editForm.polaRozpoznane} onChange={(e) => setEditForm({ ...editForm, polaRozpoznane: e.target.value })} className="mt-1 w-full px-3 py-3 rounded-xl border border-[#2a2a2a] bg-[#101010] text-[#eaeaea] font-mono text-xs" />
            </label>
            <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-[#2a2a2a]">
              <button onClick={() => { setOpenDocId(null); setLogId(openDocId); }} className="px-3 py-2 rounded-lg text-xs font-bold border border-[#2a2a2a] text-[#8a8a8a] hover:text-white">Historia zmian</button>
              <div className="flex gap-2">
                <button onClick={handleCloseDoc} disabled={savingEdit} className="px-3 py-2 rounded-lg text-xs font-bold border border-[#2a2a2a] text-[#8a8a8a] hover:text-white disabled:opacity-50">Anuluj</button>
                <button onClick={handleSaveDocument} disabled={savingEdit} className="px-4 py-2 rounded-lg text-xs font-bold bg-[#e61e1e] text-white disabled:opacity-50">{savingEdit ? "Zapisuję…" : "Zapisz zmiany"}</button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      <ChangeLogView isOpen={!!logId} onClose={handleCloseLog} rekordId={logId || ""} _typ="document" />

      <DeleteConfirm
        isOpen={!!deleteId}
        onClose={() => { setDeleteId(null); setDeleteName(""); }}
        onDelete={handleDeleteConfirmed}
        recordName={deleteName}
        relatedCount={0}
        relatedTypes={[]}
      />
    </div>
  );
}
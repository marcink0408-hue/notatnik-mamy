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
  const { data, remove } = useStore();
  const documents = data.documents || [];

  const [search, setSearch] = useState("");
  const [rokFilter, setRokFilter] = useState("");
  const [miesiacFilter, setMiesiacFilter] = useState("");
  const [sprzedawcaFilter, setSprzedawcaFilter] = useState("");
  const [typFilter, setTypFilter] = useState("");
  const [kategoriaFilter, setKategoriaFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [openDocId, setOpenDocId] = useState<string | null>(null);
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
    setOpenDocId(id);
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
        <Modal isOpen={true} onClose={handleCloseDoc} title="Dokument – szczegóły">
          <div className="space-y-4">
            {(() => {
              const d = documents.find((x) => x.id === openDocId);
              if (!d) return <div className="text-center py-8 text-[#8a8a8a]">Ładowanie…</div>;
              return (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs font-bold text-[#8a8a8a] uppercase">Nazwa</div>
                      <div className="font-bold text-[#eaeaea] text-sm">{d.nazwaPliku}</div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#8a8a8a] uppercase">Rodzaj</div>
                      <div className="font-bold text-[#eaeaea] text-sm">{DOCUMENT_TYPE_LABELS[d.typ] || d.typ}</div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#8a8a8a] uppercase">Sprzedawca</div>
                      <div className="font-bold text-[#eaeaea] text-sm">{d.sprzedawca || "-"}</div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#8a8a8a] uppercase">Data</div>
                      <div className="font-bold text-[#eaeaea] text-sm">{`${String(d.miesiąc).padStart(2, "0")}.${d.rok}`}</div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#8a8a8a] uppercase">Kategoria</div>
                      <div className="font-bold text-[#eaeaea] text-sm">{d.kategoria || "-"}</div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#8a8a8a] uppercase">Status</div>
                      <div className={`font-bold text-[10px] ${d.status === "potwierdzony" ? "text-[#22c55e]" : "text-[#f59e0b]"}`} uppercase>
                        {d.status === "potwierdzony" ? "Potwierdzony" : "Do uzupełnienia"}
                      </div>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-[#2a2a2a]">
                    <div className="text-xs font-bold text-[#8a8a8a] uppercase mb-2">Powiązane rekordy i historia zmian</div>
                    <ChangeLogView isOpen={true} onClose={handleCloseLog} rekordId={d.id} _typ="document" />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button onClick={handleCloseDoc} className="px-3 py-1.5 rounded-lg text-xs font-bold border border-[#2a2a2a] text-[#8a8a8a] hover:text-white hover:border-[#e61e1e]">Zamknij</button>
                  </div>
                </>
              );
            })()}
          </div>
        </Modal>
      )}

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
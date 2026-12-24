// Notatnik Mamy – Paragony i dokumenty (pages/Receipts.tsx).
// Widok czyta i edytuje wyłącznie przez wspólny magazyn (useStore / @/lib/store).
// Paragony i dokumenty to encje Document z odpowiednim typem.

import { useState, useCallback, useEffect, useMemo } from "react";
import { useStore } from "@/lib/store";
import { formatPLN, formatDatePL } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { DeleteConfirm } from "@/components/ui/DeleteConfirm";
import { ChangeLogView } from "@/components/ui/ChangeLogView";
import { FileText, Receipt, Plus } from "lucide-react";
import { validateDocument } from "@/lib/validation";
import { redactRecord } from "@/lib/redact";
import type { TransactionStatus } from "@/lib/types";

const RECEIPT_CATEGORIES = ["Żywność", "Chemia i kosmetyki", "Dom i wyposażenie", "Rachunki i media", "Transport", "Zdrowie", "Dzieci i rodzina", "Ubrania", "Rozrywka", "Inne"];
const DOCUMENT_TYPES = ["Zakup i gwarancja", "Sprzęt AGD", "Sprzęt RTV", "Dokumenty domowe", "Dokumenty samochodowe", "Dokumenty rodzinne", "Dokumenty medyczne", "Umowy", "Inne"];

const DOC_TYPE_MAP: Record<string, string> = {
  "Zakup i gwarancja": "Paragon sklepowy",
  "Sprzęt AGD": "Faktura/rachunek",
  "Sprzęt RTV": "Faktura/rachunek",
  "Dokumenty domowe": "Umowa",
  "Dokumenty samochodowe": "Umowa",
  "Dokumenty rodzinne": "Umowa",
  "Dokumenty medyczne": "Pasek wypłaty",
  Umowy: "Umowa",
  Inne: "Zakup internetowy",
};

export default function Receipts() {
  const { data, bankTransactions, add, update, remove, removeRelated } = useStore();
  const documents = data.documents || [];
  const bankTx = bankTransactions || [];

  const [tab, setTab] = useState<"receipts" | "documents">("receipts");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editType, setEditType] = useState<"receipt" | "document">("receipt");
  const [form, setForm] = useState({
    store: "",
    date: "",
    total: 0,
    category: "Inne",
    items: "",
    description: "",
    imageUrl: "",
    name: "",
    typ: "Inne",
    warrantyEnd: "",
    amount: 0,
    kanał: "stacjonarny" as const,
    linkedBankTx: "",
  });
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteName, setDeleteName] = useState("");
  const [logId, setLogId] = useState<string | null>(null);
  const [logTyp, setLogTyp] = useState("");

  useEffect(() => {
    const hash = window.location.hash;
    const qm = hash.indexOf("?");
    const params = qm >= 0 ? new URLSearchParams(hash.slice(qm + 1)) : new URLSearchParams();
    setTab(params.get("tab") === "documents" ? "documents" : "receipts");
  }, []);

  const itemsToText = useCallback((items: { name: string; quantity?: number; unitPrice?: number; lineTotal?: number }[]) => {
    if (!items?.length) return "";
    return items.map((it) => `- ${it.name} ${it.quantity ?? ""} × ${it.unitPrice ?? ""} = ${it.lineTotal ?? ""} zł`).join("\n");
  }, []);

  const handleSave = useCallback(async () => {
    const rok = form.date ? parseInt(form.date.slice(0, 4), 10) : new Date().getFullYear();
    const miesiąc = form.date ? parseInt(form.date.slice(5, 7), 10) : new Date().getMonth() + 1;
    const docTyp = editType === "receipt" ? "Paragon sklepowy" : (DOC_TYPE_MAP[form.typ] || "Zakup internetowy");

    const entry = {
      typ: docTyp,
      nazwaPliku: editType === "receipt" ? (form.store || "Paragon") : form.name,
      rok,
      miesiąc,
      sprzedawca: editType === "receipt" ? form.store : form.store || "",
      kategoria: editType === "receipt" ? form.category : form.typ,
      kanał: form.kanał,
      polaRozpoznane: {
        total: form.total,
        amount: form.amount,
        items: form.items,
        description: form.description,
        warrantyEnd: form.warrantyEnd,
        date: form.date,
        linkedBankTx: form.linkedBankTx,
      },
      ocrConfidence: undefined,
    };

    // Walidacja wymaganych pól per typ dokumentu
    const walidacja = validateDocument(docTyp as any, entry);
    const status: TransactionStatus = walidacja.poprawne ? "potwierdzony" : "do_uzupelnienia";

    if (!walidacja.poprawne) {
      alert(`Uzupełnij wymagane pola: ${walidacja.brakujące.join(", ")}. Rekord zostanie zapisany jako „do uzupełnienia” i wyłączony z obliczeń.`);
    }

    const entryZWalidacja = {
      ...entry,
      status,
      polaRozpoznane: redactRecord(entry.polaRozpoznane || {}),
    };

    if (editingId) {
      await update("documents", editingId, entryZWalidacja as any);
    } else {
      await add("documents", entryZWalidacja as any);
    }
    setOpen(false);
  }, [form, editingId, editType, add, update]);

  const handleEdit = (item: any, type: "receipt" | "document") => {
    setEditType(type);
    setEditingId(item.id);
    setOpen(true);
    if (type === "receipt") {
      setForm({
        store: item.sprzedawca || item.store || "",
        date: item.data || item.date || "",
        total: item.polaRozpoznane?.total || item.total || 0,
        category: item.kategoria || "Inne",
        items: item.polaRozpoznane?.items || item.items || "",
        description: item.polaRozpoznane?.description || item.description || "",
        imageUrl: "",
        name: "",
        typ: item.kategoria || "Inne",
        warrantyEnd: item.polaRozpoznane?.warrantyEnd || "",
        amount: item.polaRozpoznane?.amount || 0,
        kanał: item.kanał || "stacjonarny",
        linkedBankTx: item.polaRozpoznane?.linkedBankTx || "",
      });
    } else {
      setForm({
        name: item.nazwaPliku || item.name || "",
        typ: item.kategoria || item.typ || "Inne",
        date: item.data || item.date || "",
        warrantyEnd: item.polaRozpoznane?.warrantyEnd || "",
        description: item.polaRozpoznane?.description || item.description || "",
        imageUrl: item.polaRozpoznane?.imageUrl || "",
        store: item.sprzedawca || "",
        total: item.polaRozpoznane?.total || 0,
        category: "Inne",
        items: "",
        amount: item.polaRozpoznane?.amount || 0,
        kanał: item.kanał || "stacjonarny",
        linkedBankTx: "",
      });
    }
  };

  const handleDelete = (id: string, name: string) => {
    setDeleteId(id);
    setDeleteName(name);
    setOpen(false);
  };

  const handleDeleteConfirmed = async (option: "detach" | "cascade" | "cancel") => {
    if (!deleteId) return;
    if (option === "cancel") {
      setDeleteId(null);
      return;
    }
    if (option === "cascade") await removeRelated("documents", deleteId, ["receiptItems", "transactions", "obligations", "warranties"]);
    await remove("documents", deleteId);
    setDeleteId(null);
    setDeleteName("");
  };

  const handleShowLog = (id: string) => {
    setLogId(id);
    setLogTyp("dokument");
  };

  const activeData = useMemo(() => {
    if (tab === "receipts") {
      return documents.filter((d) => d.typ === "Paragon sklepowy");
    }
    return documents.filter((d) => d.typ !== "Paragon sklepowy");
  }, [documents, tab]);

  const filtered = activeData.filter((item: any) => {
    const searchText = tab === "receipts" ? (item.sprzedawca || item.nazwaPliku || "") : (item.nazwaPliku || item.sprzedawca || "");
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
              setForm({ store: "", date: "", total: 0, category: "Inne", items: "", description: "", imageUrl: "", name: "", typ: "Inne", warrantyEnd: "", amount: 0, kanał: "stacjonarny" as const, linkedBankTx: "" });
              setEditType(tab === "receipts" ? "receipt" : "document");
              setEditingId(null);
              setOpen(true);
            }}>
              <Plus size={20} /> Dodaj {tab === "receipts" ? "paragon" : "dokument"}
            </Button>
          </div>

          <Input label="Szukaj" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tab === "receipts" ? "Szukaj po sklepie…" : "Szukaj po nazwie…"} className="mb-4" />



          {filtered.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((item: any) => (
                <div key={item.id} className="bg-[#141414] rounded-xl border border-[#2a2a2a] p-4 overflow-hidden">
                  <div className="flex items-center justify-between mb-3">
                    <div className="font-bold text-[#eaeaea] text-sm">{tab === "receipts" ? (item.sprzedawca || item.nazwaPliku) : (item.nazwaPliku || item.sprzedawca)}</div>
                    <Badge variant={tab === "receipts" ? "expense" : "document"}>{tab === "receipts" ? item.kategoria : item.kategoria || item.typ}</Badge>
                  </div>
                  <div className="text-[#e61e1e] font-bold text-lg mb-1">{tab === "receipts" ? formatPLN((item.polaRozpoznane && item.polaRozpoznane.total) || item.total || 0) : formatDatePL(item.data || item.date || "")}</div>
                  <div className="text-xs text-[#8a8a8a] font-bold mb-2">{tab === "receipts" ? formatDatePL(item.data || item.date || "") : item.kategoria || item.typ}</div>
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" onClick={() => handleEdit(item, tab === "receipts" ? "receipt" : "document")}>Edytuj</Button>
                    <Button variant="danger" size="sm" onClick={() => handleDelete(item.id, item.nazwaPliku || item.sprzedawca || "Rekord")}>Usuń</Button>
                    <button onClick={() => handleShowLog(item.id)} className="text-[10px] text-[#8a8a8a] underline hover:text-white">Historia</button>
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
              <select value={form.kanał} onChange={(e) => setForm({ ...form, kanał: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
                <option value="stacjonarny">Stacjonarny</option>
                <option value="internet">Internet</option>
              </select>
              <div className="space-y-1"><label className="text-xs font-bold text-[#8a8a8a] uppercase tracking-wide">Produkty (tekst/JSON)</label><textarea value={form.items} onChange={(e) => setForm({ ...form, items: e.target.value })} rows={3} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-medium outline-none focus:border-[#e61e1e]" /></div>
              <Input label="Opis" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              <label className="block text-xs font-bold text-[#8a8a8a] mb-1">Powiąż z transakcją bankową</label>
              <select value={form.linkedBankTx} onChange={(e) => setForm({ ...form, linkedBankTx: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e] mb-2">
                <option value="">Brak powiązania</option>
                {bankTx.map((t) => (
                  <option key={t.id} value={t.id}>
                    {formatDatePL(t.data)} · {t.sprzedawca || t.contractorCanon || t.contractorRaw || "-"} · {formatPLN(Math.abs(t.kwota || 0))} · {t.kategoria}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <>
              <Input label="Nazwa dokumentu" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <select value={form.typ} onChange={(e) => setForm({ ...form, typ: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
                  {DOCUMENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <Input label="Data wystawienia" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                <Input label="Kwota (PLN)" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: parseFloat(e.target.value) || 0 })} />
              </div>
              <div className="space-y-1"><label className="text-xs font-bold text-[#8a8a8a] uppercase tracking-wide">Opis</label><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-medium outline-none focus:border-[#e61e1e]" /></div>
            </>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave}>{editingId ? "Zapisz zmiany" : "Zapisz"}</Button>
          </div>
        </div>
      </Modal>

      <DeleteConfirm
        isOpen={!!deleteId}
        onClose={() => { setDeleteId(null); setDeleteName(""); }}
        onDelete={handleDeleteConfirmed}
        recordName={deleteName}
        relatedCount={0}
        relatedTypes={[]}
      />

      <ChangeLogView isOpen={!!logId} onClose={() => setLogId(null)} rekordId={logId || ""} _typ={logTyp} />
    </div>
  );
}

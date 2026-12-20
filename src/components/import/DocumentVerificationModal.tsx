// Notatnik Mamy – okno weryfikacji dokumentu (przebudowane).
import { useState, useCallback, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { AlertCircle, CheckCircle2, RotateCcw, Image as ImgIcon, FileText, ChevronDown, ChevronUp, Trash2, Edit2, Save as SaveIcon } from "lucide-react";
import { parseAmountPL } from "@/utils/format";
import type { ParsedField, ParserResult } from "@/lib/parsers/base";
import type { ImportDocumentType } from "./DocumentTypeSelector";
import { useStore } from "@/lib/store";
import type { ProductAlias, TransactionStatus } from "@/lib/types";
import { applyAlias, createAlias } from "@/lib/aliases";
import { validateDocument } from "@/lib/validation";
import { redactText, redactRecord } from "@/lib/redact";
import { parseReceiptDocumentAdvanced, type ReceiptItemParsed } from "@/lib/parsers/receiptParser";

export interface PendingDocument {
  index: number;
  file: File;
  dataUrl: string | null;
  docType: ImportDocumentType;
  ocrText: string;
  parserResult: ParserResult;
  status: "pending" | "verified" | "error";
  error?: string;
}

const EXPENSE_CATEGORIES = ["Spożywcze", "Chemia i kosmetyki", "Elektronika", "Odzież", "Paliwo", "Leki", "Opłaty mieszkaniowe", "Media", "Rozrywka", "Inne"];

interface ReceiptProductRowProps {
  item: ReceiptItemParsed;
  index: number;
  onUpdate: (index: number, updates: ReceiptItemParsed) => void;
  onRemove: (index: number) => void;
  categories: string[];
}

function ReceiptProductRow({ item, index, onUpdate, onRemove, categories }: ReceiptProductRowProps) {
  const [editing, setEditing] = useState(false);
  const [nazwa, setNazwa] = useState(item.nazwa);
  const [ilość, setIlość] = useState(String(item.ilość));
  const [cena, setCena] = useState(String(item.cena));
  const [wartość, setWartość] = useState(String(item.wartość));
  const [kategoria, setKategoria] = useState(item.kategoria);

  const handleSave = () => {
    const nIlość = parseAmountPL(ilość) ?? 1;
    const nCena = parseAmountPL(cena) ?? 0;
    const nWartość = parseAmountPL(wartość) ?? 0;
    onUpdate(index, { nazwa, ilość: nIlość, cena: nCena, wartość: nWartość, kategoria, needsReview: false });
    setEditing(false);
  };

  return (
    <div className="border border-[#2a2a2a] rounded-xl bg-[#1e1e1e] p-3 mb-2 flex flex-col md:flex-row md:items-center gap-2">
      <div className="flex-1 min-w-0">
        {editing ? (
          <input value={nazwa} onChange={(e) => setNazwa(e.target.value)} className="w-full px-2 py-1.5 text-sm text-[#eaeaea] bg-[#2a2a2a] border border-[#e61e1e] rounded focus:outline-none" autoFocus />
        ) : (
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#eaeaea] text-sm truncate">{item.nazwa}</span>
            {item.needsReview && <span className="text-[10px] text-[#f59e0b]">do sprawdzenia</span>}
          </div>
        )}
      </div>
      <div className="w-full md:w-20">
        {editing ? (
          <input value={ilość} onChange={(e) => setIlość(e.target.value)} className="w-full px-2 py-1.5 text-sm text-[#eaeaea] bg-[#2a2a2a] border border-[#e61e1e] rounded focus:outline-none" />
        ) : (
          <span className="text-sm text-[#8a8a8a] block">{item.ilość}</span>
        )}
      </div>
      <div className="w-full md:w-24">
        {editing ? (
          <input value={cena} onChange={(e) => setCena(e.target.value)} className="w-full px-2 py-1.5 text-sm text-[#eaeaea] bg-[#2a2a2a] border border-[#e61e1e] rounded focus:outline-none" />
        ) : (
          <span className="text-sm text-[#8a8a8a] block">{item.cena.toFixed(2)} zł</span>
        )}
      </div>
      <div className="w-full md:w-24">
        {editing ? (
          <input value={wartość} onChange={(e) => setWartość(e.target.value)} className="w-full px-2 py-1.5 text-sm text-[#eaeaea] bg-[#2a2a2a] border border-[#e61e1e] rounded focus:outline-none" />
        ) : (
          <span className="text-sm font-bold text-[#eaeaea] block">{item.wartość.toFixed(2)} zł</span>
        )}
      </div>
      <div className="w-full md:w-28">
        {editing ? (
          <select value={kategoria} onChange={(e) => setKategoria(e.target.value)} className="w-full px-2 py-1.5 text-sm text-[#eaeaea] bg-[#2a2a2a] border border-[#e61e1e] rounded focus:outline-none">{categories.map((c) => <option key={c} value={c}>{c}</option>)}</select>
        ) : (
          <span className="text-sm text-[#8a8a8a] block">{item.kategoria}</span>
        )}
      </div>
      <div className="w-full md:w-16 flex items-center justify-end gap-1">
        {!editing ? (
          <>
            <button onClick={() => setEditing(true)} className="p-1.5 text-[#8a8a8a] hover:text-white" title="Edytuj"><Edit2 size={14} /></button>
            <button onClick={() => onRemove(index)} className="p-1.5 text-[#8a8a8a] hover:text-[#ef4444]" title="Usuń"><Trash2 size={14} /></button>
          </>
        ) : (
          <>
            <button onClick={handleSave} className="p-1.5 text-[#22c55e] hover:text-white" title="Zapisz"><SaveIcon size={14} /></button>
            <button onClick={() => setEditing(false)} className="p-1.5 text-[#8a8a8a] hover:text-white" title="Anuluj"><RotateCcw size={14} /></button>
          </>
        )}
      </div>
    </div>
  );
}

export interface DocumentVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: PendingDocument;
  aliases: ProductAlias[];
  onSave: (entry: any, docType: ImportDocumentType, aliasesToSave?: ProductAlias[]) => void;
  saving: boolean;
}

export function DocumentVerificationModal({ isOpen, onClose, document, aliases, onSave, saving }: DocumentVerificationModalProps) {
  const { add } = useStore();
  const [initialized, setInitialized] = useState(false);
  const [showRawOcr, setShowRawOcr] = useState(false);
  const [rememberCorrection, setRememberCorrection] = useState(true);
  const [newItemNazwa, setNewItemNazwa] = useState("");
  const [newItemIlość, setNewItemIlość] = useState("1");
  const [newItemCena, setNewItemCena] = useState("");
  const [newItemWartość, setNewItemWartość] = useState("");
  const [newItemKategoria, setNewItemKategoria] = useState("Inne");

  const [form, setForm] = useState<{ [key: string]: any }>({});
  const [items, setItems] = useState<ReceiptItemParsed[]>([]);

  useEffect(() => {
    if (isOpen && document && !initialized) {
      const pr = document.parserResult as any;
      const base: { [key: string]: any } = {
        store: "", date: "", total: "", nip: "", numerDokumentu: "",
        receiptCategory: "Inne", description: "", płatność: "",
      };

      if (document.docType === "Paragon sklepowy" && pr.pola) {
        const pola = pr.pola;
        const get = (key: string) => pola[key];
        const fv = (p: ParsedField | null | undefined) => (p && p.value != null ? String(p.value) : "");

        base.store = fv(get("sklep")) || "";
        base.date = fv(get("data")) || "";
        base.total = fv(get("suma")) || "";
        base.nip = fv(get("nip")) || "";
        base.numerDokumentu = fv(get("numerDokumentu")) || "";
        base.płatność = fv(get("płatność")) || "";

        const applyTo = (tekst: string) => {
          if (!tekst) return tekst;
          const matched = applyAlias(tekst, aliases);
          return matched.automatycznie ? matched.nazwa : tekst;
        };
        base.store = applyTo(base.store);

        const advanced = pr.pola.items?.value;
        if (advanced && Array.isArray(advanced)) {
          setItems(advanced.map((it: any) => ({
            nazwa: it.nazwa || "",
            ilość: it.ilość ?? 1,
            cena: it.cena ?? 0,
            wartość: it.wartość ?? 0,
            kategoria: it.kategoria || "Inne",
            pewność: it.pewność || "średnia",
            surowyWiersz: it.surowyWiersz || "",
            needsReview: it.pewność === "niska",
          })));
        }
      }

      setForm(base);
      setInitialized(true);
    }
  }, [isOpen, document, aliases, initialized]);

  const setField = useCallback((key: string, value: any) => {
    setForm((v) => ({ ...v, [key]: value }));
  }, []);

  const addItem = useCallback(() => {
    const nIlość = parseAmountPL(newItemIlość) ?? 1;
    const nCena = parseAmountPL(newItemCena) ?? 0;
    const nWartość = parseAmountPL(newItemWartość) ?? 0;
    if (!newItemNazwa.trim() && nWartość === 0) return;
    const it: ReceiptItemParsed = {
      nazwa: newItemNazwa.trim() || "Nieznany produkt",
      ilość: nIlość,
      cena: nCena,
      wartość: nWartość,
      kategoria: newItemKategoria,
      pewność: "niska",
      surowyWiersz: "dodane ręcznie",
      needsReview: true,
    };
    setItems((prev) => [...prev, it]);
    setNewItemNazwa("");
    setNewItemIlość("1");
    setNewItemCena("");
    setNewItemWartość("");
  }, [newItemNazwa, newItemIlość, newItemCena, newItemWartość, newItemKategoria]);

  const updateItem = useCallback((index: number, updates: ReceiptItemParsed) => {
    setItems((prev) => prev.map((it, i) => i === index ? { ...it, ...updates } : it));
  }, []);

  const removeItem = useCallback((index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const sumaPozycji = useMemo(() => items.reduce((a, it) => a + it.wartość, 0), [items]);
  const sumaParagonu = parseAmountPL(form.total) ?? 0;
  const diff = Math.abs(sumaPozycji - sumaParagonu);
  const sumaZgodna = diff <= Math.max(0.02, sumaParagonu * 0.02);

  const handleSave = useCallback(() => {
    const aliasesToSave: ProductAlias[] = [];
    if (rememberCorrection) {
      const addAliasIfChanged = (rozpoznany: string, poprawiona: string, kategoria: string, sprzedawca?: string) => {
        if (!rozpoznany || !poprawiona) return;
        const normRoz = rozpoznany.toLowerCase().replace(/[^a-z0-9]/g, "");
        const normPop = poprawiona.toLowerCase().replace(/[^a-z0-9]/g, "");
        if (normRoz !== normPop) {
          aliasesToSave.push(createAlias(rozpoznany, poprawiona, kategoria, sprzedawca, false));
        }
      };
      if (form.store) addAliasIfChanged(form.store, form.store, form.receiptCategory || "Inne");
    }

    const status: TransactionStatus = sumaZgodna && form.store && form.date && form.total ? "potwierdzony" : "do_uzupelnienia";

    const entry = {
      typ: "Paragon sklepowy",
      nazwaPliku: form.store || document.file.name,
      rok: form.date ? parseInt(form.date.slice(0, 4), 10) : new Date().getFullYear(),
      miesiąc: form.date ? parseInt(form.date.slice(5, 7), 10) : new Date().getMonth() + 1,
      sprzedawca: form.store,
      kategoria: form.receiptCategory || "Inne",
      polaRozpoznane: {
        store: form.store,
        date: form.date,
        total: form.total,
        nip: form.nip,
        numerDokumentu: form.numerDokumentu,
        płatność: form.płatność,
        items: items.map((it) => ({ nazwa: it.nazwa, ilość: it.ilość, cena: it.cena, wartość: it.wartość, kategoria: it.kategoria, pewność: it.pewność })),
        sumaPozycji,
        sumaParagonu,
        sumaZgodna,
        description: form.description,
        surowyTekst: document.ocrText,
      },
      ocrConfidence: undefined,
      status,
    };

    const walidacja = validateDocument("Paragon sklepowy" as any, entry);
    if (!walidacja.poprawne) {
      entry._wymagaUzupełnienia = walidacja.brakujące;
      entry._komunikatWalidacji = walidacja.komunikat;
    }

    if (entry.polaRozpoznane.surowyTekst) {
      entry.polaRozpoznane.surowyTekst = redactText(entry.polaRozpoznane.surowyTekst);
    }
    entry.polaRozpoznane = redactRecord(entry.polaRozpoznane);

    onSave(entry, document.docType, aliasesToSave.length > 0 ? aliasesToSave : undefined);
  }, [form, items, sumaPozycji, sumaParagonu, sumaZgodna, rememberCorrection, document, onSave]);

  const isImage = document.dataUrl && document.file.type.startsWith("image/");
  const isPdf = document.dataUrl && document.file.type === "application/pdf";

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Weryfikacja: ${document.file.name}`}>
      <div className="flex flex-col h-full">
        <div className="bg-[#1e1e1e] border-b border-[#2a2a2a] px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#8a8a8a] uppercase">Dokument {document.index + 1}</span>
            <Badge variant="default">{document.docType}</Badge>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#8a8a8a]">
            {document.file.name} · {(document.file.size / 1024).toFixed(1)} kB
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#8a8a8a] uppercase">Podgląd dokumentu</span>
              </div>
              <div className="flex-1 rounded-xl border-2 border-[#2a2a2a] bg-[#1e1e1e] flex items-center justify-center overflow-hidden relative min-h-[300px]">
                {isImage && document.dataUrl && <img src={document.dataUrl} alt="Podgląd" className="max-w-full max-h-full object-contain" />}
                {isPdf && document.dataUrl && <embed src={document.dataUrl} type="application/pdf" className="w-full h-full object-contain" />}
                {!document.dataUrl && (
                  <div className="p-6 text-center">
                    {isImage ? <ImgIcon size={32} className="text-[#8a8a8a] mx-auto mb-2" /> : <FileText size={32} className="text-[#8a8a8a] mx-auto mb-2" />}
                    <div className="text-xs text-[#8a8a8a]">Brak podglądu</div>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-8 flex flex-col gap-4">
              <Card header="Dane paragonu" className="flex-1">
                <div className="p-4 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#8a8a8a] uppercase">Sklep</label>
                      <input value={form.store || ""} onChange={(e) => setField("store", e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] focus:border-[#e61e1e] outline-none" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#8a8a8a] uppercase">Data</label>
                      <input type="date" value={form.date || ""} onChange={(e) => setField("date", e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] focus:border-[#e61e1e] outline-none" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#8a8a8a] uppercase">Suma (PLN)</label>
                      <input type="text" value={form.total || ""} onChange={(e) => setField("total", e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] focus:border-[#e61e1e] outline-none" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#8a8a8a] uppercase">NIP</label>
                      <input value={form.nip || ""} onChange={(e) => setField("nip", e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] focus:border-[#e61e1e] outline-none" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#8a8a8a] uppercase">Numer dokumentu</label>
                      <input value={form.numerDokumentu || ""} onChange={(e) => setField("numerDokumentu", e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] focus:border-[#e61e1e] outline-none" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#8a8a8a] uppercase">Płatność</label>
                      <input value={form.płatność || ""} onChange={(e) => setField("płatność", e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] focus:border-[#e61e1e] outline-none" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#8a8a8a] uppercase">Kategoria</label>
                    <select value={form.receiptCategory || "Inne"} onChange={(e) => setField("receiptCategory", e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] focus:border-[#e61e1e] outline-none">{EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#8a8a8a] uppercase">Opis</label>
                    <textarea value={form.description || ""} onChange={(e) => setField("description", e.target.value)} rows={2} className="w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] focus:border-[#e61e1e] outline-none" />
                  </div>
                </div>
              </Card>
              <Card header="Produkty paragonu" className="flex-1">
                <div className="p-4 space-y-4">
                  <div className="p-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e]">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-[#8a8a8a] uppercase">Suma pozycji</span>
                      <span className={sumaZgodna ? "text-[#22c55e] font-bold" : "text-[#ef4444] font-bold"}>{sumaPozycji.toFixed(2)} zł</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#8a8a8a] uppercase">Suma paragonu</span>
                      <span className="text-sm text-[#eaeaea]">{sumaParagonu.toFixed(2)} zł</span>
                    </div>
                    {!sumaZgodna && (
                      <div className="mt-2 p-2 rounded border border-[#ef4444]/30 bg-[#2a1f1f]/40 text-xs text-[#ef4444]">
                        <AlertCircle size={12} className="mr-1 inline" /> Suma pozycji nie zgadza się z sumą paragonu. Sprawdź rozpoznane produkty.
                      </div>
                    )}
                    {sumaZgodna && (
                      <div className="mt-2 p-2 rounded border border-[#22c55e]/30 bg-[#1f2a1f]/40 text-xs text-[#22c55e]">
                        <CheckCircle2 size={12} className="mr-1 inline" /> Suma pozycji zgadza się z sumą paragonu.
                      </div>
                    )}
                  </div>

                  <div className="max-h-64 overflow-y-auto border border-[#2a2a2a] rounded-xl bg-[#1e1e1e]">
                    {items.length === 0 ? (
                      <div className="p-4 text-center text-xs text-[#8a8a8a]">Brak rozpoznanych pozycji. Dodaj je ręcznie poniżej.</div>
                    ) : (
                      items.map((it, i) => (
                        <ReceiptProductRow key={i} item={it} index={i} onUpdate={updateItem} onRemove={removeItem} categories={EXPENSE_CATEGORIES} />
                      ))
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
                    <input placeholder="Nazwa produktu" value={newItemNazwa} onChange={(e) => setNewItemNazwa(e.target.value)} className="px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] focus:border-[#e61e1e] outline-none text-sm" />
                    <input placeholder="Ilość" value={newItemIlość} onChange={(e) => setNewItemIlość(e.target.value)} className="px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] focus:border-[#e61e1e] outline-none text-sm" />
                    <input placeholder="Cena j." value={newItemCena} onChange={(e) => setNewItemCena(e.target.value)} className="px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] focus:border-[#e61e1e] outline-none text-sm" />
                    <input placeholder="Wartość" value={newItemWartość} onChange={(e) => setNewItemWartość(e.target.value)} className="px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] focus:border-[#e61e1e] outline-none text-sm" />
                    <button onClick={addItem} className="bg-[#e61e1e] text-white px-4 py-2 rounded-xl font-bold hover:bg-[#b91515] text-sm">Dodaj</button>
                  </div>
                </div>
              </Card>

              <div className="group">
                <div className="cursor-pointer flex items-center gap-2 text-xs font-bold text-[#8a8a8a] underline py-1" onClick={() => setShowRawOcr(!showRawOcr)}>
                  {showRawOcr ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  Pokaż surowy odczyt OCR / tekst PDF
                </div>
                {showRawOcr && (
                  <div className="mt-3 p-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-xs text-[#8a8a8a] max-h-64 overflow-y-auto font-mono">{document.ocrText}</div>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="bg-[#141414] border-t border-[#2a2a2a] px-6 py-4 shrink-0 flex items-center justify-between gap-2">
      <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
        <input type="checkbox" checked={rememberCorrection} onChange={(e) => setRememberCorrection(e.target.checked)} className="rounded border-[#2a2a2a] bg-[#1e1e1e] text-[#e61e1e] focus:ring-[#e61e1e]" /> Zapamiętaj poprawki dla kolejnych importów
      </label>
      <div className="flex gap-2">
        <Button variant="ghost" onClick={onClose}>Anuluj</Button>
        <Button variant="primary" onClick={handleSave} disabled={saving}>
          {saving ? "Zapisywanie" : "Zapisz dokument"}
        </Button>
      </div>
    </div>
        </div>
  </Modal>
  );
}

// Notatnik Mamy – okno weryfikacji dokumentu (przebudowane).
import { useState, useCallback, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import {
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Image as ImgIcon,
  FileText,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Edit2,
  Save as SaveIcon,
} from "lucide-react";
import { parseAmountPL } from "@/utils/format";
import type { ParserResult } from "@/lib/parsers/base";
import type { ImportDocumentType } from "./DocumentTypeSelector";
import { useStore } from "@/lib/store";
import type { ProductAlias, TransactionStatus } from "@/lib/types";
import { applyAlias, createAlias } from "@/lib/aliases";
import { validateDocument } from "@/lib/validation";
import { redactText, redactRecord } from "@/lib/redact";
import { type ReceiptItemParsed } from "@/lib/parsers/receiptParser";
import { categorizeProduct, categorizeReceiptItems, type ProductCategory, CATEGORY_LABELS } from "@/lib/productCategorizer";

import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type PDFPageProxy } from "pdfjs-dist";
GlobalWorkerOptions.workerSrc = `${import.meta.env.BASE_URL}pdf.worker.min.mjs`;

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

const RECEIPT_CATEGORIES = ["Żywność", "Chemia i kosmetyki", "Dom i wyposażenie", "Rachunki i media", "Transport", "Zdrowie", "Dzieci i rodzina", "Ubrania", "Rozrywka", "Inne"];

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
  ocrSpaceStage?: string | null;
  ocrSpaceStageText?: string;
}

export function DocumentVerificationModal({ isOpen, onClose, document, aliases, onSave, saving, ocrSpaceStage, ocrSpaceStageText }: DocumentVerificationModalProps) {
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

  // Podgląd PDF ze zmianą strony
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pdfPageCanvas, setPdfPageCanvas] = useState<HTMLCanvasElement | null>(null);
  const [pdfRendering, setPdfRendering] = useState(false);

  useEffect(() => {
    if (isOpen && document && !initialized) {
      const pr = document.parserResult as any;
      const base: { [key: string]: any } = {
        store: "", date: "", total: "", nip: "", numerDokumentu: "",
        receiptCategory: "Inne", description: "", płatność: "",
      };

      if (pr.pola) {
        const get = (key: string) => {
          const p = pola[key];
          return p != null && p.value != null ? String(p.value) : "";
        };
        const applyTo = (tekst: string) => {
          if (!tekst) return tekst;
          const matched = applyAlias(tekst, aliases);
          return matched.automatycznie ? matched.nazwa : tekst;
        };

        if (document.docType === "Paragon sklepowy") {
          base.store = applyTo(get("sklep")) || "";
          base.date = get("data") || "";
          base.total = get("suma") || "";
          base.nip = get("nip") || "";
          base.numerDokumentu = get("numerDokumentu") || "";
          base.płatność = get("płatność") || "";
          base.receiptCategory = "Inne";
          base.description = "";
          const advanced = pr.pola.items?.value;
          if (advanced && Array.isArray(advanced)) {
            setItems(advanced.map((it: any) => {
              const cat = categorizeProduct(it.nazwa || "");
              return {
                nazwa: it.nazwa || "",
                ilość: it.ilość ?? 1,
                cena: it.cena ?? 0,
                wartość: it.wartość ?? 0,
                kategoria: cat.kategoria,
                pewność: cat.pewność,
                surowyWiersz: it.surowyWiersz || "",
                needsReview: cat.needsReview || it.pewność === "niska",
              };
            }));
          }
        } else if (document.docType === "Faktura/rachunek") {
          base.sprzedawca = applyTo(get("dostawca") || get("sprzedawca")) || "";
          base.nip = get("nip") || "";
          base.numerFaktury = get("numerFaktury") || get("numerDokumentu") || "";
          base.dataWystawienia = get("dataWystawienia") || get("data") || "";
          base.dataSprzedazy = get("dataSprzedazy") || "";
          base.terminPłatności = get("terminPłatności") || "";
          base.netto = get("netto") || "";
          base.vat = get("vat") || "";
          base.brutto = get("brutto") || get("kwota") || "";
          base.pozostaleDoZaplaty = get("pozostaleDoZaplaty") || "";
        } else if (document.docType === "Pasek wypłaty") {
          base.pracodawca = get("pracodawca") || "";
          base.okresRozliczeniowy = get("okresRozliczeniowy") || "";
          base.dataWypłaty = get("dataWypłaty") || get("data") || "";
          base.wynagrodzenieBrutto = get("wynagrodzenieBrutto") || "";
          base.wynagrodzenieNetto = get("wynagrodzenieNetto") || "";
          base.skladnikiWypłaty = get("skladnikiWypłaty") || "";
          base.potrącenia = get("potrącenia") || "";
          base.kwotaWypłacona = get("kwotaWypłacona") || get("kwota") || "";
        } else if (document.docType === "Umowa") {
          base.nazwa = applyTo(get("nazwa") || get("kontrahent")) || "";
          base.rodzajUmowy = get("rodzajUmowy") || "";
          base.dataRozpoczęcia = get("dataRozpoczęcia") || "";
          base.dataZakończenia = get("dataZakończenia") || "";
          base.okresObowiązywania = get("okresObowiązywania") || "";
          base.kwotaZobowiązania = get("kwotaZobowiązania") || get("kwota") || "";
          base.częstotliwośćPłatności = get("częstotliwośćPłatności") || "";
          base.terminyPłatności = get("terminyPłatności") || "";
        } else if (document.docType === "Kredyt/harmonogram rat") {
          base.nazwa = applyTo(get("nazwa")) || "";
          base.kwotaRaty = get("kwotaRaty") || "";
          base.liczbaRat = get("liczbaRat") || "";
          base.pozostałeRat = get("pozostałeRat") || "";
          base.terminyRat = get("terminyRat") || "";
          base.saldo = get("saldo") || "";
          base.oprocentowanie = get("oprocentowanie") || "";
        } else if (document.docType === "Gwarancja/dowód zakupu") {
          base.produkt = applyTo(get("produkt")) || "";
          base.sklep = applyTo(get("sklep")) || "";
          base.dataZakupu = get("dataZakupu") || "";
          base.okresMiesięcy = get("okresMiesięcy") || "";
          base.dataKońca = get("dataKońca") || "";
          base.cenaZakupu = get("cenaZakupu") || get("kwota") || "";
        } else if (document.docType === "Zakup internetowy") {
          base.nazwa = applyTo(get("nazwa")) || "";
          base.kwota = get("kwota") || "";
          base.data = get("data") || "";
          base.numerZamówienia = get("numerZamówienia") || get("numerDokumentu") || "";
          base.sklep = applyTo(get("sklep")) || "";
        }
      }

      setForm(base);
      setInitialized(true);
    }
  }, [isOpen, document, aliases, initialized]);

  // Inicjalizacja dokumentu PDF do podglądu (lokalnie, bez wysyłki pliku)
  useEffect(() => {
    if (!isOpen || !document) return;
    if (document.dataUrl && document.file.type === "application/pdf") {
      let cancelled = false;
      (async () => {
        try {
          const arrayBuffer = await document.file.arrayBuffer();
          const doc = await getDocument({ data: arrayBuffer }).promise;
          if (!cancelled) setPdfDoc(doc);
          if (!cancelled) setPdfPage(1);
          if (!cancelled) renderPdfPage(1);
        } catch {
          if (!cancelled) setPdfDoc(null);
        }
      })();
      return () => {
        cancelled = true;
      };
    } else {
      setPdfDoc(null);
      setPdfPageCanvas(null);
      setPdfPage(1);
    }
  }, [isOpen, document]);

  const renderPdfPage = useCallback(
    async (pageNumber: number) => {
      if (!pdfDoc || pdfRendering) return;
      setPdfRendering(true);
      try {
        const page: PDFPageProxy = await pdfDoc.getPage(pageNumber);
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = window.document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          await page.render({ canvas: canvas, canvasContext: ctx, viewport }).promise;
          setPdfPageCanvas(canvas);
          setPdfPage(pageNumber);
        }
      } catch {
        setPdfPageCanvas(null);
      } finally {
        setPdfRendering(false);
      }
    },
    [pdfDoc, pdfRendering]
  );

  const pr = (document.parserResult as any) || {};
  const pola = pr.pola || {};
  const pageSources = pr.pageSources || {};

  const getField = useCallback(
    (key: string) => {
      const p = pola[key];
      return {
        value: p != null && p.value != null ? String(p.value) : "",
        confidence: p?.pewność || "średnia",
        page: pageSources[key],
        needsReview: p?.pewność === "niska" || pr.wymagająUwagi?.includes(key),
      };
    },
    [pola, pageSources, pr.wymagająUwagi]
  );

  const CONF_BADGE: Record<string, string> = {
    wysoka: "text-[#22c55e] border-[#22c55e]/50 bg-[#1f2a1f]/40",
    średnia: "text-[#f59e0b] border-[#f59e0b]/50 bg-[#3a2a1f]/40",
    niska: "text-[#ef4444] border-[#ef4444]/50 bg-[#2a1f1f]/40",
  };

  const RenderField = ({
    key,
    label,
    type = "text",
    selectOptions,
    rows,
  }: {
    key: string;
    label: string;
    type?: string;
    selectOptions?: string[];
    rows?: number;
  }) => {
    const f = getField(key);
    return (
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <label className="text-xs font-bold text-[#8a8a8a] uppercase tracking-wide">{label}</label>
          <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${CONF_BADGE[f.confidence]}`}>
            {f.confidence === "wysoka" ? (
              <span className="text-[#22c55e]"><CheckCircle2 size={10} className="mr-1" /></span>
            ) : f.confidence === "niska" ? (
              <span className="text-[#ef4444]"><AlertCircle size={10} className="mr-1" /></span>
            ) : (
              <span className="text-[#f59e0b]">średnia</span>
            )}
          </span>
          {f.page && (
            <span className="text-[9px] text-[#6b6b6b] border border-[#2a2a2a] px-1.5 py-0 rounded">strona {f.page}</span>
          )}
          {f.needsReview && <span className="text-[9px] text-[#ef4444] font-bold">do sprawdzenia</span>}
        </div>
        {selectOptions ? (
          <select
            value={form[key] || ""}
            onChange={(e) => setField(key, e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] outline-none focus:border-[#e61e1e]"
          >
            <option value=""></option>
            {selectOptions.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        ) : rows ? (
          <textarea
            value={form[key] || ""}
            onChange={(e) => setField(key, e.target.value)}
            rows={rows}
            className="w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] outline-none focus:border-[#e61e1e]"
          />
        ) : (
          <input
            type={type}
            value={form[key] || ""}
            onChange={(e) => setField(key, e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] outline-none focus:border-[#e61e1e]"
          />
        )}
      </div>
    );
  };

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

  // Automatyczna kategoryzacja produktów z paragonu
  const nazwyProduktów = items.map((it) => it.nazwa).filter((n) => n.trim().length > 0);
  const kategoriaResult = useMemo(() => categorizeReceiptItems(nazwyProduktów), [nazwyProduktów]);
  const kategoriaSummary = kategoriaResult.kategorieParagonu;
  const wszystkiePewne = kategoriaResult.wszystkiePewne;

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

    // Pola specyficzne dla typu dokumentu (inne niż paragon) – zapis z formularza, bez surowego tekstu PDF
    if (document.docType !== "Paragon sklepowy") {
      const typ = document.docType;
      const getF = (k: string) => String(form[k] || "");
      const spec: Record<string, any> = {};
      if (typ === "Faktura/rachunek") {
        Object.assign(spec, {
          sprzedawca: getF("sprzedawca"), nip: getF("nip"), numerFaktury: getF("numerFaktury"),
          dataWystawienia: getF("dataWystawienia"), dataSprzedazy: getF("dataSprzedazy"),
          terminPłatności: getF("terminPłatności"), netto: getF("netto"), vat: getF("vat"),
          brutto: getF("brutto"), pozostaleDoZaplaty: getF("pozostaleDoZaplaty"),
        });
      } else if (typ === "Pasek wypłaty") {
        Object.assign(spec, {
          pracodawca: getF("pracodawca"), okresRozliczeniowy: getF("okresRozliczeniowy"),
          dataWypłaty: getF("dataWypłaty"), wynagrodzenieBrutto: getF("wynagrodzenieBrutto"),
          wynagrodzenieNetto: getF("wynagrodzenieNetto"), skladnikiWypłaty: getF("skladnikiWypłaty"),
          potrącenia: getF("potrącenia"), kwotaWypłacona: getF("kwotaWypłacona"),
        });
      } else if (typ === "Umowa") {
        Object.assign(spec, {
          nazwa: getF("nazwa"), rodzajUmowy: getF("rodzajUmowy"), dataRozpoczęcia: getF("dataRozpoczęcia"),
          dataZakończenia: getF("dataZakończenia"), okresObowiązywania: getF("okresObowiązywania"),
          kwotaZobowiązania: getF("kwotaZobowiązania"), częstotliwośćPłatności: getF("częstotliwośćPłatności"),
          terminyPłatności: getF("terminyPłatności"),
        });
      } else if (typ === "Kredyt/harmonogram rat") {
        Object.assign(spec, {
          nazwa: getF("nazwa"), kwotaRaty: getF("kwotaRaty"), liczbaRat: getF("liczbaRat"),
          pozostałeRat: getF("pozostałeRat"), terminyRat: getF("terminyRat"), saldo: getF("saldo"),
          oprocentowanie: getF("oprocentowanie"),
        });
      } else if (typ === "Gwarancja/dowód zakupu") {
        Object.assign(spec, {
          produkt: getF("produkt"), sklep: getF("sklep"), dataZakupu: getF("dataZakupu"),
          okresMiesięcy: getF("okresMiesięcy"), dataKońca: getF("dataKońca"), cenaZakupu: getF("cenaZakupu"),
        });
      } else if (typ === "Zakup internetowy") {
        Object.assign(spec, {
          nazwa: getF("nazwa"), kwota: getF("kwota"), data: getF("data"),
          numerZamówienia: getF("numerZamówienia"), sklep: getF("sklep"),
        });
      }
      const dateFields = [spec.dataWystawienia, spec.data, spec.dataWypłaty, spec.dataZakończenia, spec.dataZakupu, spec.dataKońca, spec.dataSprzedazy];
      const firstDate = dateFields.find((d) => d && /^\d{4}-\d{2}-\d{2}$/.test(d));
      entry.typ = typ;
      entry.sprzedawca = spec.sprzedawca || spec.pracodawca || spec.nazwa || spec.produkt || document.file.name;
      entry.kategoria = "Inne";
      entry.polaRozpoznane = { ...entry.polaRozpoznane, ...spec, surowyTekst: undefined };
      if (firstDate) {
        entry.rok = parseInt(firstDate.slice(0, 4), 10);
        entry.miesiąc = parseInt(firstDate.slice(5, 7), 10);
      }
    }

    const walidacja = validateDocument(document.docType as any, entry);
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
          {document.ocrSpaceResponse && ocrSpaceStage && (
            <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-3 mb-2">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-bold text-[#e61e1e]">OCR.space</span>
                <span className={`text-[10px] px-2 py-0.5 rounded ${ocrSpaceStage === "gotowe" ? "bg-[#1f2a1f]/40 text-[#22c55e]" : "bg-[#2a2a2a]/50 text-[#8a8a8a]"}`}>
                  {ocrSpaceStage}
                </span>
              </div>
              <div className="text-xs text-[#8a8a8a]">{ocrSpaceStageText || "Przetwarzanie…"}</div>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#8a8a8a] uppercase">Podgląd dokumentu</span>
              </div>
              <div className="flex-1 rounded-xl border-2 border-[#2a2a2a] bg-[#1e1e1e] flex items-center justify-center overflow-hidden relative min-h-[300px]">
                {isImage && document.dataUrl && (
                  <img src={document.dataUrl} alt="Podgląd" className="max-w-full max-h-full object-contain" />
                )}
                {isPdf && document.dataUrl && (
                  <div className="w-full h-full flex flex-col min-h-[300px]">
                    {pdfRendering && (
                      <div className="flex items-center justify-center py-4 text-xs text-[#8a8a8a]">Renderowanie strony…</div>
                    )}
                    {!pdfRendering && pdfDoc && pdfPageCanvas && (
                      <div>
                        <div className="flex-1 flex items-center justify-center bg-[#141414]"></div>
                        <div className="absolute inset-0 pointer-events-none flex items-end justify-center p-2">
                          <img src={pdfPageCanvas.toDataURL()} alt="Podgląd PDF" className="max-w-full max-h-full shadow-lg rounded" />
                        </div>
                      </div>
                    )}
                    {pdfDoc && (
                      <div className="flex items-center justify-center gap-2 px-2 py-1 border-t border-[#2a2a2a] bg-[#1a1a1a]">
                        <button
                          onClick={() => renderPdfPage(Math.max(1, pdfPage - 1))}
                          disabled={pdfPage <= 1 || pdfRendering}
                          className="px-2 py-1 rounded text-xs text-[#8a8a8a] hover:text-white disabled:opacity-50"
                        >
                          <ChevronLeft size={14} /> Poprzednia
                        </button>
                        <span className="text-xs text-[#8a8a8a] w-8 text-center">
                          {pdfPage} / {pdfDoc.numPages}
                        </span>
                        <button
                          onClick={() => renderPdfPage(Math.min(pdfDoc.numPages, pdfPage + 1))}
                          disabled={pdfPage >= pdfDoc.numPages || pdfRendering}
                          className="px-2 py-1 rounded text-xs text-[#8a8a8a] hover:text-white disabled:opacity-50"
                        >
                          Następna <ChevronRight size={14} />
                        </button>
                        <span className="text-xs text-[#8a8a8a] ml-2">Stron: {pdfDoc.numPages}</span>
                      </div>
                    )}
                    {!pdfDoc && !pdfRendering && (
                      <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
                        <FileText size={32} className="text-[#8a8a8a] mb-2" />
                        <div className="text-xs text-[#8a8a8a]">Brak podglądu PDF</div>
                      </div>
                    )}
                  </div>
                )}
                {!document.dataUrl && (
                  <div className="p-6 text-center">
                    {isImage ? <ImgIcon size={32} className="text-[#8a8a8a] mx-auto mb-2" /> : <FileText size={32} className="text-[#8a8a8a] mx-auto mb-2" />}
                    <div className="text-xs text-[#8a8a8a]">Brak podglądu</div>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-8 flex flex-col gap-4">
              <Card header={`Dane ${document.docType}`} className="flex-1">
                <div className="p-4 space-y-3">
                  {document.docType === "Paragon sklepowy" && (
                    <div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="store" label="Sklep" />
                        <RenderField key="date" label="Data" type="date" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="total" label="Suma (PLN)" />
                        <RenderField key="receiptCategory" label="Kategoria paragonu" selectOptions={RECEIPT_CATEGORIES} />
                      </div>

                      {/* Kategoria zakupionych towarów z automatycznej kategoryzacji */}
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-[#8a8a8a] uppercase">Kategorie towarów na paragonie</label>
                        <div className="flex flex-wrap gap-2">
                          {kategoriaSummary.length > 0 ? (
                            kategoriaSummary.map((cat) => (
                              <span key={cat.kategoria} className={`px-3 py-1.5 rounded text-xs font-bold border ${cat.pewność === "wysoka" ? "bg-[#1f2a1f]/40 border-[#22c55e]/50 text-[#22c55e]" : cat.pewność === "średnia" ? "bg-[#3a2a1f]/40 border-[#f59e0b]/50 text-[#f59e0b]" : "bg-[#2a1f1f]/40 border-[#ef4444]/50 text-[#ef4444]"}`}>
                                {CATEGORY_LABELS[cat.kategoria]} ({cat.liczba})
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-[#8a8a8a]">Nie rozpoznano kategorii produktów</span>
                          )}
                          {!wszystkiePewne && (
                            <span className="text-[10px] text-[#f59e0b] flex items-center gap-1">
                              <AlertCircle size={10} /> Niektóre produkty wymagają sprawdzenia
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#8a8a8a] uppercase">Opis</label>
                        <textarea
                          value={form.description || ""}
                          onChange={(e) => setField("description", e.target.value)}
                          rows={2}
                          className="w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] outline-none focus:border-[#e61e1e]"
                        />
                      </div>
                    </div>
                  )}
                  {document.docType === "Faktura/rachunek" && (
                    <div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="sprzedawca" label="Sprzedawca / dostawca" />
                        <RenderField key="nip" label="NIP sprzedawcy" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="numerFaktury" label="Numer faktury" />
                        <RenderField key="dataWystawienia" label="Data wystawienia" type="date" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="dataSprzedazy" label="Data sprzedaży" type="date" />
                        <RenderField key="terminPłatności" label="Termin płatności" type="date" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="netto" label="Kwota netto" />
                        <RenderField key="vat" label="VAT" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="brutto" label="Kwota brutto" />
                        <RenderField key="pozostaleDoZaplaty" label="Pozostało do zapłaty" />
                      </div>
                    </div>
                  )}
                  {document.docType === "Pasek wypłaty" && (
                    <div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="pracodawca" label="Pracodawca" />
                        <RenderField key="okresRozliczeniowy" label="Okres rozliczeniowy" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="dataWypłaty" label="Data wypłaty" type="date" />
                        <RenderField key="wynagrodzenieBrutto" label="Wynagrodzenie brutto" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="wynagrodzenieNetto" label="Wynagrodzenie netto" />
                        <RenderField key="skladnikiWypłaty" label="Inne składniki wypłaty" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="potrącenia" label="Potrącenia" />
                        <RenderField key="kwotaWypłacona" label="Kwota wypłacona" />
                      </div>
                    </div>
                  )}
                  {document.docType === "Umowa" && (
                    <div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="nazwa" label="Kontrahent / firma" />
                        <RenderField key="rodzajUmowy" label="Rodzaj umowy" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="dataRozpoczęcia" label="Data rozpoczęcia" type="date" />
                        <RenderField key="dataZakończenia" label="Data zakończenia" type="date" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="okresObowiązywania" label="Okres obowiązywania" />
                        <RenderField key="kwotaZobowiązania" label="Kwota zobowiązania" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="częstotliwośćPłatności" label="Częstotliwość płatności" />
                        <RenderField key="terminyPłatności" label="Terminy płatności" />
                      </div>
                    </div>
                  )}
                  {document.docType === "Kredyt/harmonogram rat" && (
                    <div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="nazwa" label="Nazwa zobowiązania" />
                        <RenderField key="kwotaRaty" label="Kwota raty" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="liczbaRat" label="Liczba rat" />
                        <RenderField key="pozostałeRat" label="Liczba rat pozostałych" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="terminyRat" label="Terminy rat" />
                        <RenderField key="saldo" label="Saldo pozostałe do spłaty" />
                      </div>
                      <div className="space-y-1">
                        <RenderField key="oprocentowanie" label="Oprocentowanie (%)" />
                      </div>
                    </div>
                  )}
                  {document.docType === "Gwarancja/dowód zakupu" && (
                    <div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="produkt" label="Nazwa produktu" />
                        <RenderField key="sklep" label="Sprzedawca" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="dataZakupu" label="Data zakupu" type="date" />
                        <RenderField key="okresMiesięcy" label="Okres gwarancji (miesiące)" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="dataKońca" label="Data końca gwarancji" type="date" />
                        <RenderField key="cenaZakupu" label="Cena zakupu" />
                      </div>
                    </div>
                  )}
                  {document.docType === "Zakup internetowy" && (
                    <div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="nazwa" label="Nazwa zakupu" />
                        <RenderField key="sklep" label="Sklep / sprzedawca" />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <RenderField key="kwota" label="Kwota" />
                        <RenderField key="data" label="Data" type="date" />
                      </div>
                      <div className="space-y-1">
                        <RenderField key="numerZamówienia" label="Numer zamówienia" />
                      </div>
                    </div>
                  )}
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

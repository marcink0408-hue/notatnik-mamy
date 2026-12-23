import { useState, useCallback, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  AlertCircle, CheckCircle2, FileText,
  ChevronLeft, ChevronRight, Edit2,
  Save as SaveIcon, Maximize, Minimize, Plus,
} from "lucide-react";
import { parseAmountPL } from "@/utils/format";
import type { ParserResult } from "@/lib/parsers/base";
import type { ImportDocumentType } from "./DocumentTypeSelector";
import type { ProductAlias, OcrStoreTemplate } from "@/lib/types";
import { saveStoreTemplate, getStoreTemplateByNip } from "@/lib/ocr/storeTemplates/templateStore";
import type { ReceiptItemParsed } from "@/lib/parsers/receiptParser";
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

export interface DocumentVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: PendingDocument;
  onSave: (
    entry: any,
    docType: ImportDocumentType,
    aliasesToSave?: Partial<ProductAlias>[]
  ) => Promise<void>;
  saving: boolean;
  ocrSpaceStageText?: string;
}

type EditableReceiptItem = ReceiptItemParsed & { _editing?: boolean };

function money(v: number | null | undefined): string {
  if (v == null || Number.isNaN(v)) return "0,00 zł";
  return v.toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " zł";
}

function parseMoney(s: string | null | undefined): number {
  if (s == null) return 0;
  return parseAmountPL(String(s)) ?? 0;
}

export function DocumentVerificationModal({
  isOpen,
  onClose,
  document,
  onSave,
  saving,
  ocrSpaceStageText,
}: DocumentVerificationModalProps) {
  const [items, setItems] = useState<EditableReceiptItem[]>(() =>
    (document.parserResult.pola.items?.value as ReceiptItemParsed[] ?? []).map((it) => ({
      ...it,
      _editing: false,
    }))
  );
  const [editedFields, setEditedFields] = useState<{
    sklep?: string;
    nip?: string;
    data?: string;
    suma?: string;
    numerDokumentu?: string;
    płatność?: string;
  }>({});

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pdfPage, setPdfPage] = useState<PDFPageProxy | null>(null);
  const [pdfPageNum, setPdfPageNum] = useState(1);
  const pdfScale = 1.2;
  const [pdfRendering, setPdfRendering] = useState(false);
  const [imageBlobUrl, setImageBlobUrl] = useState<string | null>(null);
  const [showFullscreenImage, setShowFullscreenImage] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateSaved, setTemplateSaved] = useState(false);

  const nip = useMemo(() => {
    const v = document.parserResult.pola.nip?.value;
    return v ? String(v).replace(/[\s\-]/g, "") : null;
  }, [document.parserResult.pola.nip?.value]);

  const parsedSuma = useMemo(() => {
    const v = document.parserResult.pola.suma?.value;
    return v == null ? null : parseMoney(v);
  }, [document.parserResult.pola.suma?.value]);

  const itemsSuma = useMemo(() => {
    return items.reduce((s, it) => s + (it.wartość ?? 0), 0);
  }, [items]);

  const sumaRozbieżność = useMemo(() => {
    if (parsedSuma == null) return null;
    return parsedSuma - itemsSuma;
  }, [parsedSuma, itemsSuma]);

  useEffect(() => {
    if (!isOpen) {
      setPdfDoc(null);
      setPdfPage(null);
      setPdfPageNum(1);
      if (imageBlobUrl && imageBlobUrl.startsWith("blob:")) {
        URL.revokeObjectURL(imageBlobUrl);
      }
      setImageBlobUrl(null);
      return;
    }
    const file = document.file;
    const type = file.type.toLowerCase();
    if (type === "application/pdf") {
      if (document.dataUrl?.startsWith("data:application/pdf")) {
        const base64 = document.dataUrl.split(",")[1];
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        getDocument({ data: bytes }).promise
          .then((doc) => {
            setPdfDoc(doc);
            setPdfPageNum(1);
            renderPage(doc, 1);
          })
          .catch((err) => {
            console.error("Błąd ładowania PDF", err);
          });
      }
      return;
    }
    if (type.startsWith("image/")) {
      if (document.dataUrl) {
        setImageBlobUrl(document.dataUrl);
      } else {
        const url = URL.createObjectURL(file);
        setImageBlobUrl(url);
      }
      return;
    }
  }, [isOpen, document, imageBlobUrl]);

  useEffect(() => {
    return () => {
      if (imageBlobUrl && imageBlobUrl.startsWith("blob:")) {
        URL.revokeObjectURL(imageBlobUrl);
      }
    };
  }, [imageBlobUrl]);

  const renderPage = useCallback(
    async (doc: PDFDocumentProxy, pageNum: number) => {
      setPdfRendering(true);
      try {
        const page = await doc.getPage(pageNum);
        const viewport = page.getViewport({ scale: pdfScale });
        const canvas = window.document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        await page.render({ canvas, viewport }).promise;
        setPdfPage(page as unknown as PDFPageProxy);
        setPdfRendering(false);
      } catch (err) {
        console.error("Błąd renderowania strony PDF", err);
        setPdfRendering(false);
      }
    },
    [pdfScale]
  );

  useEffect(() => {
    if (pdfDoc && pdfPageNum >= 1 && pdfPageNum <= pdfDoc.numPages) {
      renderPage(pdfDoc, pdfPageNum);
    }
  }, [pdfDoc, pdfPageNum, pdfScale, renderPage]);
  const itemCount = items.length;

  const addItem = useCallback(() => {
    const nowy: EditableReceiptItem = {
      nazwa: "",
      ilość: 1,
      jednostka: "szt",
      cena: 0,
      wartość: 0,
      kategoria: "",
      pewność: "niska",
      needsReview: true,
      surowyWiersz: "",
      _editing: true,
    };
    setItems((prev) => [...prev, nowy]);
  }, []);

  const removeItem = useCallback((idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  const updateItemField = useCallback((idx: number, field: keyof ReceiptItemParsed, value: any) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value, needsReview: true } : it)));
  }, []);

  const toggleItemEdit = useCallback((idx: number) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, _editing: !it._editing } : it)));
  }, []);

  const updateHeaderField = useCallback((field: keyof typeof editedFields, value: string) => {
    setEditedFields((prev) => ({ ...prev, [field]: value }));
  }, []);

  const getHeaderValue = useCallback(
    (field: string) => {
      const v = editedFields[field as keyof typeof editedFields];
      if (v !== undefined) return v;
      const pola = document.parserResult.pola;
      const f = pola[field];
      return f?.value != null ? String(f.value) : "";
    },
    [document.parserResult.pola, editedFields]
  );

  const isParagon = document.docType === "Paragon sklepowy";
  const canSave = isParagon
    ? items.length > 0 && items.every((it) => it.nazwa && it.cena > 0 && it.wartość > 0)
    : true;

  const handleSave = useCallback(async () => {
    const pola = { ...document.parserResult.pola };
    const setField = (field: string, value: string) => {
      const trimmed = value.trim();
      pola[field] = { value: trimmed || null, pewność: trimmed ? "wysoka" : "średnia" };
    };
    setField("sklep", getHeaderValue("sklep"));
    setField("nip", getHeaderValue("nip"));
    setField("data", getHeaderValue("data"));
    setField("suma", getHeaderValue("suma"));
    setField("numerDokumentu", getHeaderValue("numerDokumentu"));
    setField("płatność", getHeaderValue("płatność"));

    if (isParagon) {
      pola.items = {
        value: items.map((it) => ({
          nazwa: it.nazwa,
          ilość: it.ilość,
          cena: it.cena,
          wartość: it.wartość,
          kategoria: it.kategoria,
          pewność: it.pewność,
          needsReview: it.needsReview,
          surowyWiersz: it.surowyWiersz,
        })),
        pewność: items.length ? "wysoka" : "niska",
      };
    }

    const entry: any = {
      ...document,
      parserResult: { ...document.parserResult, pola },
    };

    const aliasesToSave: Partial<ProductAlias>[] = [];
    if (isParagon && nip) {
      for (const it of items) {
        if (it.needsReview && it.surowyWiersz && it.nazwa && it.nazwa !== it.surowyWiersz) {
          aliasesToSave.push({
            rozpoznanyTekst: it.surowyWiersz,
            poprawionaNazwa: it.nazwa,
            kategoria: it.kategoria || "",
            sprzedawca: nip,
            zapamiętaneAutomatycznie: false,
          });
        }
      }
    }

    try {
      await onSave(entry, document.docType, aliasesToSave.length > 0 ? aliasesToSave : undefined);
    } catch (err) {
      console.error("Błąd zapisu dokumentu", err);
    }
  }, [document, items, nip, getHeaderValue, onSave, isParagon]);

  const handleSaveTemplate = useCallback(async () => {
    if (!nip) return;
    setSavingTemplate(true);
    try {
      const existing = await getStoreTemplateByNip(nip);
      const kolumny: OcrStoreTemplate["kolumny"] = {};
      const regułySumy: string[] = [];
      const oznaczeniaVAT: string[] = [];

      const vatLines = document.ocrText
        .split("\n")
        .filter((l) => /\b(vat|ptu|podatek)\b/i.test(l));
      if (vatLines.length) oznaczeniaVAT.push(...vatLines.map((l) => l.trim()));

      if (parsedSuma != null) regułySumy.push(`SUMA: ${parsedSuma.toFixed(2)}`);

      const record: Partial<OcrStoreTemplate> & { nip: string } = {
        nip,
        nazwa: getHeaderValue("sklep") || "Nieznany sprzedawca",
        układ: "nieznany",
        kolumny,
        regułyŁączeniaLinii: [],
        regułyIlości: items.map((it) => (it.jednostka ? `${it.nazwa}: ilość ${it.ilość} ${it.jednostka}` : `${it.nazwa}: ilość ${it.ilość}`)),
        regułyCen: items.map((it) => `${it.nazwa}: cena ${money(it.cena)}`),
        regułyWartości: items.map((it) => `${it.nazwa}: wartość ${money(it.wartość)}`),
        regułySumy,
        oznaczeniaVAT,
        aliasyProduktów: Object.fromEntries(
          items
            .filter((it) => it.surowyWiersz && it.nazwa !== it.surowyWiersz)
            .map((it) => [it.surowyWiersz, it.nazwa])
        ),
        korektyOcr: {},
        liczbaDokumentów: (existing?.liczbaDokumentów ?? 0) + 1,
      };

      await saveStoreTemplate(record);
      setTemplateSaved(true);
    } catch (err) {
      console.error("Błąd zapisu szablonu sklepu", err);
    } finally {
      setSavingTemplate(false);
    }
  }, [nip, items, parsedSuma, document.ocrText, getHeaderValue, money]);

  const handleClose = useCallback(() => {
    setPdfDoc(null);
    setPdfPage(null);
    setImageBlobUrl(null);
    setShowFullscreenImage(false);
    onClose();
  }, [onClose]);
  if (!isOpen) return null;

  const hasSumaWarning = sumaRozbieżność != null && Math.abs(sumaRozbieżność) > 0.01;

  return (
    <div
      className="fixed inset-0 z-[100] bg-[#0b0b0b]/95 backdrop-blur-sm flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Weryfikacja dokumentu"
    >
      <header className="flex-shrink-0 flex items-center justify-between px-6 py-4 border-b border-[#222] bg-[#0a0a0a]/80">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-[#e61e1e] flex items-center justify-center">
            <FileText className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-lg text-white">Weryfikacja dokumentu</h1>
            <p className="text-xs text-[#9ca3af]">
              {document.file.name} • {document.docType}
              {ocrSpaceStageText ? ` • ${ocrSpaceStageText}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={hasSumaWarning ? "destructive" : "default"}>
            {hasSumaWarning ? `Uwaga: rozbieżność sumy ${money(sumaRozbieżność)}` : "Wszystkie pola uzupełnione"}
          </Badge>
          <Button variant="ghost" size="sm" onClick={handleClose}>
            Zamknij
          </Button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <section className="flex-1 flex flex-col min-w-0 border-r border-[#222] bg-[#0a0a0a] relative">
          <div className="absolute top-4 left-4 z-10 flex items-center gap-2 bg-[#0a0a0a]/90 px-3 py-1.5 rounded-lg border border-[#222]">
            <span className="text-xs text-[#9ca3af]">Podgląd</span>
            {!showFullscreenImage && (
              <Button variant="ghost" size="sm" onClick={() => setShowFullscreenImage(true)}><Maximize className="w-4 h-4" /></Button>
            )}
            {showFullscreenImage && (
              <Button variant="ghost" size="sm" onClick={() => setShowFullscreenImage(false)}><Minimize className="w-4 h-4" /></Button>
            )}
          </div>

          <div className="flex-1 overflow-auto p-6 flex items-center justify-center bg-[#080808] relative">
            {pdfRendering && (
              <div className="flex flex-col items-center gap-2 text-[#9ca3af] text-xs">
                Renderowanie strony {pdfPageNum}…
              </div>
            )}
            {showFullscreenImage ? (
              <div className="fixed inset-0 z-[101] bg-black flex items-center justify-center p-4">
                <button
                  onClick={() => setShowFullscreenImage(false)}
                  className="absolute top-4 right-4 text-white/70 hover:text-white"
                >
                  ✕
                </button>
                {pdfDoc ? (
                  <canvas
                    className="max-w-[95vw] max-h-[90vh] object-contain"
                    width={pdfPage ? (pdfPage as any).getViewport({ scale: 1.5 }).width : 0}
                    height={pdfPage ? (pdfPage as any).getViewport({ scale: 1.5 }).height : 0}
                  />
                ) : imageBlobUrl ? (
                  <img src={imageBlobUrl} className="max-w-[95vw] max-h-[90vh] object-contain" alt="Podgląd" />
                ) : (
                  <div className="text-[#666]">Brak podglądu</div>
                )}
              </div>
            ) : pdfDoc ? (
              <canvas
                className="max-w-full max-h-full object-contain"
                width={(pdfPage as any)?.getViewport ? (pdfPage as any).getViewport({ scale: pdfScale }).width : 600}
                height={(pdfPage as any)?.getViewport ? (pdfPage as any).getViewport({ scale: pdfScale }).height : 400}
              />
            ) : imageBlobUrl ? (
              <img src={imageBlobUrl} className="max-w-full max-h-full object-contain" alt="Podgląd dokumentu" />
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-[#666]">
                <FileText className="w-16 h-16 opacity-20" />
                <p className="mt-2 text-sm">Brak podglądu dokumentu</p>
              </div>
            )}
          </div>

          {pdfDoc && pdfDoc.numPages > 1 && (
            <div className="flex-shrink-0 px-4 py-2 border-t border-[#222] bg-[#0a0a0a] flex items-center justify-between">
              <span className="text-xs text-[#9ca3af]">Strona {pdfPageNum} z {pdfDoc.numPages}</span>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" disabled={pdfPageNum <= 1} onClick={() => setPdfPageNum((p) => p - 1)}>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="sm" disabled={pdfPageNum >= pdfDoc.numPages} onClick={() => setPdfPageNum((p) => p + 1)}>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </section>
        <section className="w-[420px] flex-shrink-0 flex flex-col border-l border-[#222] bg-[#0f0f0f] overflow-y-auto">
          <form className="p-6 space-y-6">
            <div>
              <h2 className="font-semibold text-white mb-3">Dane dokumentu</h2>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-[#9ca3af] mb-1">Sprzedawca</label>
                  <input
                    className="w-full bg-[#1a1a1a] border border-[#333] rounded px-3 py-2 text-white text-sm focus:border-[#e61e1e] outline-none"
                    value={getHeaderValue("sklep")}
                    onChange={(e) => updateHeaderField("sklep", e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#9ca3af] mb-1">NIP</label>
                    <input
                      className="w-full bg-[#1a1a1a] border border-[#333] rounded px-3 py-2 text-white text-sm focus:border-[#e61e1e] outline-none"
                      value={getHeaderValue("nip")}
                      onChange={(e) => updateHeaderField("nip", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9ca3af] mb-1">Data</label>
                    <input
                      className="w-full bg-[#1a1a1a] border border-[#333] rounded px-3 py-2 text-white text-sm focus:border-[#e61e1e] outline-none"
                      value={getHeaderValue("data")}
                      onChange={(e) => updateHeaderField("data", e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#9ca3af] mb-1">Suma</label>
                    <input
                      className="w-full bg-[#1a1a1a] border border-[#333] rounded px-3 py-2 text-white text-sm focus:border-[#e61e1e] outline-none"
                      value={getHeaderValue("suma")}
                      onChange={(e) => updateHeaderField("suma", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9ca3af] mb-1">Płatność</label>
                    <input
                      className="w-full bg-[#1a1a1a] border border-[#333] rounded px-3 py-2 text-white text-sm focus:border-[#e61e1e] outline-none"
                      value={getHeaderValue("płatność")}
                      onChange={(e) => updateHeaderField("płatność", e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-[#9ca3af] mb-1">Numer dokumentu</label>
                  <input
                    className="w-full bg-[#1a1a1a] border border-[#333] rounded px-3 py-2 text-white text-sm focus:border-[#e61e1e] outline-none"
                    value={getHeaderValue("numerDokumentu")}
                    onChange={(e) => updateHeaderField("numerDokumentu", e.target.value)}
                  />
                </div>
              </div>
            </div>
            {isParagon && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-semibold text-white">Produkty ({itemCount})</h2>
                  <Button variant="ghost" size="sm" onClick={addItem}><Plus className="w-4 h-4" />Dodaj produkt</Button>
                </div>
                <div className="space-y-2 max-h-[40vh] overflow-y-auto pr-2">
                  {items.map((it, idx) => (
                    <div key={idx} className="bg-[#161616] border border-[#2a2a2a] rounded-lg p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className={`text-xs font-medium ${it.needsReview ? "text-[#fca5a5]" : "text-[#9ca3af]"}`}>
                          {it.needsReview ? "⚠" : "✓"} {it.nazwa || "(bez nazwy)"}
                        </span>
                        <button
                          onClick={() => toggleItemEdit(idx)}
                          className="text-[#9ca3af] hover:text-white"
                        >
                          {it._editing ? <SaveIcon className="w-4 h-4" /> : <Edit2 className="w-4 h-4" />}
                        </button>
                      </div>
                      {it._editing ? (
                        <div className="space-y-2">
                          <input
                            className="w-full bg-[#1a1a1a] border border-[#333] rounded px-2 py-1.5 text-white text-sm focus:border-[#e61e1e] outline-none"
                            value={it.nazwa}
                            onChange={(e) => updateItemField(idx, "nazwa", e.target.value)}
                          />
                          <div className="grid grid-cols-4 gap-2">
                            <input
                              className="bg-[#1a1a1a] border border-[#333] rounded px-2 py-1.5 text-white text-sm focus:border-[#e61e1e] outline-none"
                              value={String(it.ilość)}
                              onChange={(e) => updateItemField(idx, "ilość", parseFloat(e.target.value) || 0)}
                            />
                            <input
                              className="bg-[#1a1a1a] border border-[#333] rounded px-2 py-1.5 text-white text-sm focus:border-[#e61e1e] outline-none"
                              value={it.jednostka || ""}
                              onChange={(e) => updateItemField(idx, "jednostka", e.target.value || null)}
                            />
                            <input
                              className="bg-[#1a1a1a] border border-[#333] rounded px-2 py-1.5 text-white text-sm focus:border-[#e61e1e] outline-none"
                              value={money(it.cena)}
                              onChange={(e) => updateItemField(idx, "cena", parseMoney(e.target.value))}
                            />
                            <input
                              className="bg-[#1a1a1a] border border-[#333] rounded px-2 py-1.5 text-white text-sm focus:border-[#e61e1e] outline-none"
                              value={money(it.wartość)}
                              onChange={(e) => updateItemField(idx, "wartość", parseMoney(e.target.value))}
                            />
                          </div>
                          <div className="flex items-center gap-2 mt-2">
                            <span className="text-xs text-[#9ca3af]">Razem: {money(it.wartość)}</span>
                            <Button variant="danger" size="sm" onClick={() => removeItem(idx)}>
                              Usuń
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-sm text-[#e5e5e5] space-y-1">
                          <div className="flex justify-between text-[#9ca3af] text-xs">
                            <span>Ilość</span><span>{it.ilość} {it.jednostka || ""}</span>
                          </div>
                          <div className="flex justify-between text-[#9ca3af] text-xs">
                            <span>Cena j.</span><span>{money(it.cena)}</span>
                          </div>
                          <div className="flex justify-between font-medium">
                            <span>Wartość</span><span>{money(it.wartość)}</span>
                          </div>
                          {it.surowyWiersz && (
                            <div className="mt-1">
                              <span className="text-xs text-[#6b7280] truncate" title={it.surowyWiersz}>
                                OCR: {it.surowyWiersz}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                {hasSumaWarning && (
                  <div className="mt-3 p-3 rounded bg-[#7f1d1d]/20 border border-[#7f1d1d]/40">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-[#fca5a5] mt-0.5" />
                      <div className="text-sm text-[#fca5a5]">
                        Suma paragonu ({money(parsedSuma ?? 0)}) różni się od sumy pozycji ({money(itemsSuma)}).
                        Uzupełnij brakujące pozycje lub koryguj kwoty.
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <details className="group mt-4">
              <summary className="cursor-pointer text-xs font-bold text-[#8a8a8a] underline flex items-center justify-between">
                <span>Pokaż surowy odczyt OCR / tekst dokumentu</span>
              </summary>
              <div className="mt-2 p-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-xs text-[#8a8a8a] max-h-64 overflow-y-auto font-mono">
                {document.ocrText}
              </div>
            </details>
          </form>
          <div className="flex-shrink-0 border-t border-[#222] p-5 bg-[#0f0f0f] flex flex-col gap-3">
            <div className="flex justify-between items-center text-xs text-[#9ca3af]">
              <span>{itemsSuma > 0 ? `Suma pozycji: ${money(itemsSuma)}` : ""}</span>
              {nip && (
                <Badge variant={templateSaved ? "secondary" : "default"}>
                  {templateSaved ? "Szablon zapisany" : nip}
                </Badge>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="ghost" onClick={handleClose} disabled={saving}>
                Anuluj
              </Button>
              <Button
                variant={isParagon ? "primary" : "ghost"}
                onClick={handleSave}
                disabled={saving || !canSave}
                className="flex items-center justify-center gap-2"
              >
                {saving ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Zapisywanie…
                  </>
                ) : (
                  <>
                    <SaveIcon className="w-4 h-4" /> Zapisz i zakończ
                  </>
                )}
              </Button>
            </div>
            {nip && !templateSaved && !savingTemplate && isParagon && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSaveTemplate}
                disabled={savingTemplate}
                className="w-full text-xs text-[#9ca3af] hover:text-white"
              >
                Zapisz szablon sklepu (NIP: {nip})
              </Button>
            )}
            {savingTemplate && (
              <div className="w-full flex items-center justify-center gap-2 text-xs text-[#9ca3af]">
                Zapisywanie szablonu…
              </div>
            )}
            {templateSaved && (
              <div className="w-full flex items-center justify-center gap-2 text-xs text-[#4ade80]">
                <CheckCircle2 className="w-3 h-3" /> Szablon sklepu zapisany
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

// Notatnik Mamy – Import dokumentów (pages/DocumentImport.tsx).
// Widok czyta i zapisuje wyłącznie przez wspólny magazyn (useStore / @/lib/store).
// Jeden punkt wejścia dla importu – wszystkie zakładki czytają z magazynu.

import { useState, useCallback, useEffect } from "react";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { DocumentTypeSelector, ImportDocumentType } from "@/components/import/DocumentTypeSelector";
import { MultiFileDropZone } from "@/components/import/MultiFileDropZone";
import { DocumentVerificationModal } from "@/components/import/DocumentVerificationModal";
import { recognizeFile } from "@/services/ocr";
import { readPdfDocument } from "@/services/ocr/pdf";
import { parseReceiptDocument, parseInvoiceDocument, parsePayslipDocument, parseWarrantyDocument, parseContractDocument, parseLoanDocument, parseOnlinePurchaseDocument } from "@/lib/parsers";
import {
  optimizeImageForOcr,
  sendToOcrSpace,
  extractFirstResult,
  parseOcrSpaceOverlay,
  type OcrSpaceResponse,
  type ImageOptimizationProgress,
  OcrSpaceError,
} from "@/lib/ocr";
import type { ParserResult } from "@/lib/parsers/base";
import { persistDocument } from "@/lib/persistDocument";
import { parseAmountPL, parseDateToISO } from "@/utils/format";
import ReczneDodawanie from "@/components/ReczneDodawanie";
import MojeDokumenty from "@/components/MojeDokumenty";

export interface PendingDocument {
  index: number;
  file: File;
  dataUrl: string | null;
  docType: ImportDocumentType;
  ocrText: string;
  parserResult: ParserResult;
  status: "pending" | "verified" | "error";
  error?: string;
  pdfPages?: number;
  pdfHasTextLayer?: boolean;
  ocrSpaceResponse?: OcrSpaceResponse;
  ocrSpaceStage?: string;
}

import { Badge } from "@/components/ui/Badge";
import type { ProductAlias } from "@/lib/types";
import { Scan, AlertCircle, CheckCircle2, Loader2 } from "lucide-react";

const RECOGNIZE_SECTIONS: Record<ImportDocumentType, { path: string; label: string }> = {
  "Paragon sklepowy": { path: "/import", label: "Moje dokumenty" },
  "Faktura/rachunek": { path: "/import", label: "Moje dokumenty" },
  "Pasek wypłaty": { path: "/przychody", label: "Przychody" },
  "Gwarancja/dowód zakupu": { path: "/import", label: "Moje dokumenty" },
  "Umowa": { path: "/import", label: "Moje dokumenty" },
  "Kredyt/harmonogram rat": { path: "/kalendarz", label: "Kalendarz" },
  "Zakup internetowy": { path: "/import", label: "Moje dokumenty" },
};

const PARSERS: Record<ImportDocumentType, (text: string) => ReturnType<typeof parseReceiptDocument>> = {
  "Paragon sklepowy": parseReceiptDocument,
  "Faktura/rachunek": parseInvoiceDocument,
  "Pasek wypłaty": parsePayslipDocument,
  "Gwarancja/dowód zakupu": parseWarrantyDocument,
  "Umowa": parseContractDocument,
  "Kredyt/harmonogram rat": parseLoanDocument,
  "Zakup internetowy": parseOnlinePurchaseDocument,
};

export default function DocumentImport() {
  const { data, add } = useStore();

  const [docType, setDocType] = useState<ImportDocumentType | null>(null);
  const [files, setFiles] = useState<Array<{ file: File; dataUrl: string | null; error: string | null }>>([]);
  const [pending, setPending] = useState<PendingDocument[]>([]);
  const [processing, setProcessing] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [verificationOpen, setVerificationOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<"idle" | "reading" | "recognizing" | "ready" | "error">("idle");
  const [statusText, setStatusText] = useState("Wybierz typ dokumentu, a następnie dodaj plik(i).");
  const [progress, setProgress] = useState(0);
  const [ocrSpaceStage, setOcrSpaceStage] = useState<"przygotowanie" | "optymalizacja" | "wysyłanie" | "analiza" | "gotowe" | null>(null);
  const [ocrSpaceStageText, setOcrSpaceStageText] = useState("");
  const [lastSaved, setLastSaved] = useState<{ path: string; label: string } | null>(null);
  const [aliases, setAliases] = useState<ProductAlias[]>([]);

  useEffect(() => {
    setAliases(data.aliases || []);
  }, [data.aliases]);

  const onFilesPrepared = useCallback((prepared: Array<{ file: File; dataUrl: string | null; error: string | null }>) => {
    setFiles((prev) => [...prev, ...prepared.filter(f => !f.error)]);
    const errors = prepared.filter(f => f.error);
    if (errors.length > 0) {
      setStatus("error");
      setStatusText(errors.map(e => e.error).join(" · "));
    }
  }, []);

  const onRemoveFile = useCallback((index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setPending((p) => p.filter((d) => d.index !== index));
  }, []);

  // OCR.space pipeline dla paragonów (obrazki)
  const processReceiptWithOcrSpace = useCallback(async (
    file: File,
    fileIndex: number,
    totalFiles: number
  ): Promise<PendingDocument | null> => {
    const stageProgress = (p: ImageOptimizationProgress) => {
      setOcrSpaceStage(p.stage as any);
      setOcrSpaceStageText(p.message);
      setProgress(p.percent);
      setStatusText(`Plik ${fileIndex + 1} z ${totalFiles}: ${p.message}`);
    };

    setStatusText(`Plik ${fileIndex + 1} z ${totalFiles}: optymalizacja zdjęcia…`);
    const optimizedBlob = await optimizeImageForOcr(file, {
      maxSizeBytes: 900 * 1024,
      maxLongSide: 1500,
      onProgress: stageProgress,
    });

    setOcrSpaceStage("wysyłanie");
    setOcrSpaceStageText("Wysyłanie do OCR.space…");
    setStatusText(`Plik ${fileIndex + 1} z ${totalFiles}: wysyłanie do OCR.space…`);
    setProgress(80);

    const ocrSpaceResponse = await sendToOcrSpace(optimizedBlob, {
      language: "pol",
      engine: "2",
      isOverlayRequired: true,
      isTable: true,
      scale: true,
      onProgress: (stage, percent) => {
        setOcrSpaceStage("analiza" as any);
        setOcrSpaceStageText(stage);
        setProgress(percent);
        setStatusText(`Plik ${fileIndex + 1} z ${totalFiles}: ${stage}…`);
      },
    });

    setOcrSpaceStage("gotowe");
    setOcrSpaceStageText("Analiza paragonu zakończona");
    setProgress(100);

    const firstResult = extractFirstResult(ocrSpaceResponse);
    const overlayResult = parseOcrSpaceOverlay(firstResult);

    const resultText = firstResult.ParsedText || "";

    const parsed: ParserResult = {
      typ: docType!,
      pola: {
        sklep: { value: overlayResult.header.sklep, pewność: overlayResult.header.sklep ? "wysoka" : "niska" },
        nip: { value: overlayResult.header.nip || null, pewność: overlayResult.header.nip ? "wysoka" : "niska" },
        data: { value: overlayResult.header.data, pewność: overlayResult.header.data ? "wysoka" : "niska" },
        suma: { value: overlayResult.header.suma, pewność: overlayResult.header.suma != null ? "wysoka" : "niska" },
        numerDokumentu: { value: overlayResult.header.numerDokumentu, pewność: overlayResult.header.numerDokumentu ? "średnia" : "niska" },
        płatność: { value: overlayResult.header.metodaPłatności, pewność: "średnia" },
        items: {
          value: overlayResult.items.map(it => ({
            nazwa: it.nazwa,
            ilość: it.ilość,
            cena: it.cena,
            wartość: it.wartość,
            kategoria: it.kategoria,
            pewność: it.pewność,
            surowyWiersz: it.surowyWiersz,
            needsReview: it.needsReview,
          })),
          pewność: overlayResult.items.length ? "wysoka" : "niska",
        },
      },
      wymagająUwagi: overlayResult.needsReview,
      surowyTekst: resultText,
    };

    return {
      index: fileIndex,
      file,
      dataUrl: URL.createObjectURL(file),
      docType: docType!,
      ocrText: resultText,
      parserResult: parsed,
      status: "pending",
      ocrSpaceResponse,
      ocrSpaceStage: "gotowe",
    };
  }, [docType]);

  const handleRecognize = useCallback(async () => {
    if (!docType) {
      setStatus("error");
      setStatusText("Najpierw wybierz typ dokumentu.");
      return;
    }
    const imageFiles = files.filter(f => f.dataUrl && !f.error);
    if (imageFiles.length === 0) {
      setStatus("error");
      setStatusText("Brak plików do rozpoznania.");
      return;
    }

    setProcessing(true);
    setStatus("recognizing");
    setPending([]);
    setCurrentIndex(0);

    const parser = PARSERS[docType];
    const newPending: PendingDocument[] = [];
    const useOcrSpace = docType === "Paragon sklepowy";

    for (let i = 0; i < imageFiles.length; i++) {
      const f = imageFiles[i];
      setCurrentIndex(i);

      try {
        if (useOcrSpace && f.file.type.startsWith("image/")) {
          const ocrDoc = await processReceiptWithOcrSpace(f.file, i, imageFiles.length);
          if (ocrDoc) {
            newPending.push(ocrDoc);
          }
          continue;
        }

        setProgress(Math.round((i / imageFiles.length) * 100));
        setStatusText(`Rozpoznawanie pliku ${i + 1} z ${imageFiles.length} (${f.file.name})…`);

        let resultText = "";
        let pdfPages: number | undefined;
        let pdfHasTextLayer: boolean | undefined;

        if (f.file.type === "application/pdf") {
          const pdf = await readPdfDocument(f.file, {
            lang: "pol+eng",
            onProgress: (p) => {
              setProgress(Math.round(((i + p.progress / 100) / imageFiles.length) * 100));
              setStatusText(`PDF ${f.file.name} — przetwarzanie…`);
            },
          });
          resultText = pdf.combinedText;
          pdfPages = pdf.pages;
          pdfHasTextLayer = pdf.hasAnyTextLayer;
          setStatusText(
            `Plik ${i + 1} z ${imageFiles.length} (${f.file.name}) — ${pdf.pages} stron${pdf.ocrPages.length ? `, OCR na ${pdf.ocrPages.length}` : ""}`
          );
        } else {
          const result = await recognizeFile(f.file, {
            lang: "pol",
            forceOcr: false,
            onProgress: (p) => {
              setProgress(Math.round(((i + p.progress / 100) / imageFiles.length) * 100));
              if (p.status === "loading...") setStatusText(`Ładowanie modelu OCR (plik ${i + 1} z ${imageFiles.length})…`);
              else if (p.status === "recognizing text") setStatusText(`OCR pliku ${i + 1} z ${imageFiles.length}…`);
            },
          });
          resultText = result.text;
        }

        const parsed = parser(resultText);

        newPending.push({
          index: i,
          file: f.file,
          dataUrl: f.dataUrl || null,
          docType,
          ocrText: resultText,
          parserResult: parsed,
          status: "pending",
          pdfPages,
          pdfHasTextLayer,
        });
      } catch (err: any) {
        if (err instanceof OcrSpaceError) {
          newPending.push({
            index: i,
            file: f.file,
            dataUrl: f.dataUrl || null,
            docType,
            ocrText: "",
            parserResult: {
              typ: docType,
              pola: {},
              wymagająUwagi: [`Błąd OCR.space: ${err.message}`],
              surowyTekst: "",
            },
            status: "error",
            error: err.message,
          });
        } else {
          newPending.push({
            index: i,
            file: f.file,
            dataUrl: f.dataUrl || null,
            docType,
            ocrText: "",
            parserResult: { typ: docType, pola: {}, wymagająUwagi: ["Błąd odczytu: " + (err?.message || "nieznany błąd")], surowyTekst: "" },
            status: "error",
            error: err?.message || "Błąd odczytu dokumentu",
          });
        }
      }
    }

    setPending(newPending);
    setProcessing(false);
    setOcrSpaceStage(null);
    setOcrSpaceStageText("");
    setStatus("ready");
    setProgress(100);
    setStatusText(`Rozpoznano ${newPending.length} plik(i). Zweryfikuj dane przed zapisaniem.`);
    setVerificationOpen(true);
  }, [docType, files, processReceiptWithOcrSpace]);

    const handleSaveDocument = useCallback(async (entry: any, docType: ImportDocumentType, aliasesToSave?: Partial<ProductAlias>[]) => {
    setSaving(true);
    try {
      const pola = entry.parserResult.pola;
      const sklep = pola.sklep?.value || "";
      const dataWartosc = pola.data?.value || "";
      const suma = pola.suma?.value;
      const nip = pola.nip?.value;
      const numerDokumentu = pola.numerDokumentu?.value;
      const płatność = pola.płatność?.value;
      const items = pola.items?.value || [];

      // Najpierw format RRRR-MM-DD, potem DD.MM.RRRR.
      const dateYmd = /^\d{4}-\d{2}-\d{2}/.test(dataWartosc) ? dataWartosc.slice(0, 10) : parseDateToISO(dataWartosc) || "";
      const rok = Number(dateYmd.slice(0, 4)) || 0;
      const miesiąc = Number(dateYmd.slice(5, 7)) || 0;

      const total = suma != null ? parseAmountPL(String(suma)) : 0;
      const status = dateYmd && total ? "potwierdzony" : "do_uzupełnienia";

      const rekord = {
        typ: docType,
        sprzedawca: sklep,
        nazwaPliku: entry.file?.name || "",
        kategoria: docType === "Pasek wypłaty" ? "Wypłata" : "Inne",
        rok,
        miesiąc,
        polaRozpoznane: {
          ...Object.fromEntries(Object.entries(pola).map(([k, v]: any) => [k, v?.value ?? null])),
          date: dateYmd,
          total,
          nip,
          numerDokumentu,
          płatność,
          items,
        },
        status,
      };

      const saved = await persistDocument(rekord, docType, data, add);
      if (!saved) {
        setSaving(false);
        return;
      }

      if (aliasesToSave && aliasesToSave.length > 0) {
        for (const a of aliasesToSave) {
          await add("aliases", a);
        }
      }

      if (status === "do_uzupełnienia") {
        const brakujące: string[] = [];
        if (!dataWartosc) brakujące.push("data");
        if (!suma) brakujące.push("suma");
        setStatusText(`Rekord zapisany jako "„do uzupełnienia”. Brakujące pola: ${brakujące.join(", ")} – wyłączony z budżetu i analizy.`);
      }

      const completedIndex = pending.findIndex(p => p.index === currentIndex);
      setPending((prev) => {
        const next = [...prev];
        if (completedIndex >= 0) next[completedIndex] = { ...next[completedIndex], status: "verified" };
        return next;
      });

      const allVerified = pending.every(p => p.status === "verified" || p.status === "error");
      if (allVerified && pending.length > 0) {
        setSaving(false);
        setVerificationOpen(false);
        setLastSaved(RECOGNIZE_SECTIONS[docType]);
        setFiles([]);
        setPending([]);
        setDocType(null);
        setStatus("idle");
        setStatusText("Wszystkie dokumenty zostały zapisane.");
      } else {
        setSaving(false);
        const nextPending = pending.find((p, idx) => idx > currentIndex && p.status === "pending");
        if (nextPending) {
          setCurrentIndex(nextPending.index);
          setVerificationOpen(true);
        }
      }
    } catch (err: any) {
      setSaving(false);
      setStatus("error");
      setStatusText("Błąd zapisu: " + (err?.message || "nieznany błąd"));
      alert("Błąd zapisu: " + (err?.message || "nieznany błąd"));
    }
  }, [add, data, pending, currentIndex]);


  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Import dokumentów</h2>
          <p className="text-[#8a8a8a] text-sm">
            Wybierz typ dokumentu, dodaj plik(i) (JPG, PNG, WEBP, PDF), rozpoznaj treść lokalnie (OCR / PDF) i zweryfikuj przed zapisaniem.
          </p>
        </div>
      </div>

      <Card>
        <div className="p-4 space-y-4">
          {status === "error" && (
            <div className="p-3 rounded-xl border border-[#ef4444]/30 bg-[#2a1f1f]/40">
              <div className="flex items-start gap-2 mb-1">
                <AlertCircle size={16} className="text-[#ef4444] shrink-0" />
                <span className="text-sm text-[#ef4444] font-bold">{statusText}</span>
              </div>
            </div>
          )}
          {status === "ready" && pending.length > 0 && (
            <div className="p-3 rounded-xl border border-[#22c55e]/30 bg-[#1f2a1f]/30">
              <div className="flex items-start gap-2 mb-2">
                <CheckCircle2 size={16} className="text-[#22c55e] shrink-0" />
                <span className="text-sm font-bold text-[#22c55e]">{statusText}</span>
              </div>
              <div className="text-xs text-[#8a8a8a]">
                Typ: <Badge variant="default">{docType || "—"}</Badge> · {pending.length} plik(i) do weryfikacji
              </div>
            </div>
          )}
          {(status === "reading" || status === "recognizing" || processing) && (
            <div className="p-3 rounded-xl border border-[#e61e1e]/30 bg-[#2a1f1f]/40">
              <div className="flex items-start gap-2 mb-2">
                <Loader2 size={16} className="text-[#e61e1e] animate-spin shrink-0" />
                <span className="text-sm font-bold text-[#e61e1e]">{statusText}</span>
              </div>
              <ProgressBar value={progress} />
            </div>
          )}
          {status === "idle" && !docType && !files.length && (
            <EmptyState icon={<Scan size={32} strokeWidth={2} />} title="Brak pliku do rozpoznania" description="Najpierw wybierz typ dokumentu, a następnie dodaj plik(i)." />
          )}

          <DocumentTypeSelector selectedType={docType} onTypeChange={setDocType} />

          {!docType ? (
            <div className="p-3 rounded-lg border border-[#2a2a2a]/30 bg-[#1e1e1e]/50 text-xs text-[#8a8a8a]">
              Wybierz typ dokumentu powyżej, aby móc dodać pliki.
            </div>
          ) : (
            <MultiFileDropZone
              disabled={processing}
              onFilesPrepared={onFilesPrepared}
              onRemoveFile={onRemoveFile}
              files={files}
            />
          )}

          {files.length > 0 && docType && !processing && !verificationOpen && (
            <div className="flex gap-2">
              <Button variant="primary" onClick={handleRecognize} disabled={processing}>
                <Scan size={18} className="mr-2" /> Rozpoznaj wszystkie pliki
              </Button>
            </div>
          )}
        </div>
      </Card>

      <ReczneDodawanie />
      <MojeDokumenty />

      {lastSaved && (
        <div className="p-4 rounded-xl border border-[#22c55e]/30 bg-[#1f2a1f]/30 flex items-center justify-between">
          <div>
            <div className="text-[#22c55e] font-bold text-sm">Zapisano do sekcji {lastSaved.label}</div>
            <div className="text-[11px] text-[#8a8a8a]">Dane z załączników trafiły do wybranej kolekcji w Firebase.</div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setLastSaved(null)}>
            OK
          </Button>
        </div>
      )}

      {verificationOpen && pending.length > 0 && (
        <DocumentVerificationModal
          isOpen={verificationOpen}
          onClose={() => setVerificationOpen(false)}
          document={pending[currentIndex]}
          onSave={handleSaveDocument}
          saving={saving}
          ocrSpaceStageText={ocrSpaceStageText}
        />
      )}
    </div>
  );
}


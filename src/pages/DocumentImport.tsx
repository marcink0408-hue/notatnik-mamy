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
import { parseReceiptDocument, parseInvoiceDocument, parsePayslipDocument, parseWarrantyDocument, parseContractDocument, parseLoanDocument, parseOnlinePurchaseDocument } from "@/lib/parsers";
import {
  optimizeImageForOcr,
  sendToOcrSpace,
  extractAllResultsText,
  type OcrSpaceResponse,
  OcrSpaceError,
  parseOcrSpaceOverlay,
} from "@/lib/ocr";
import type { ParserResult } from "@/lib/parsers/base";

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
  "Paragon sklepowy": { path: "/paragony", label: "Paragony i dokumenty" },
  "Faktura/rachunek": { path: "/rachunki", label: "Rachunki" },
  "Pasek wypłaty": { path: "/przychody", label: "Przychody" },
  "Gwarancja/dowód zakupu": { path: "/paragony?tab=documents", label: "Paragony i dokumenty" },
  "Umowa": { path: "/paragony?tab=documents", label: "Paragony i dokumenty" },
  "Kredyt/harmonogram rat": { path: "/dlugi", label: "Długi" },
  "Zakup internetowy": { path: "/paragony?tab=documents", label: "Paragony i dokumenty" },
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
  const { add } = useStore();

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

  const { data } = useStore();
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

  // OCR.space pipeline dla wszystkich dokumentów i wszystkich stron PDF
  const processFileWithOcrSpace = useCallback(async (
    file: File,
    fileIndex: number,
    totalFiles: number,
    parser: (text: string) => ParserResult
  ): Promise<PendingDocument> => {
    const reportProgress = (stage: string, percent: number) => {
      setOcrSpaceStage(stage.includes("optymal") ? "optymalizacja" : stage.includes("wysył") ? "wysyłanie" : "analiza");
      setOcrSpaceStageText(stage);
      setProgress(percent);
      setStatusText(`Plik ${fileIndex + 1} z ${totalFiles}: ${stage}…`);
    };

    let uploadBlob: Blob = file;
    let uploadName = file.name;
    if (file.type.startsWith("image/")) {
      setOcrSpaceStage("optymalizacja");
      reportProgress("optymalizacja zdjęcia", 10);
      uploadBlob = await optimizeImageForOcr(file, {
        maxSizeBytes: 980 * 1024,
        maxLongSide: 2600,
        onProgress: (p) => reportProgress(p.message, p.percent),
      });
      uploadName = file.name.replace(/\.[^.]+$/, "") + ".jpg";
      uploadBlob = new Blob([uploadBlob], { type: "image/jpeg" });
    } else if (file.type === "application/pdf") {
      reportProgress("przygotowanie wielostronicowego PDF", 15);
    } else {
      throw new OcrSpaceError("Nieobsługiwany format dokumentu.", "UNSUPPORTED_FILE");
    }

    const ocrSpaceResponse = await sendToOcrSpace(uploadBlob, {
      language: "pol",
      engine: "2",
      isOverlayRequired: true,
      isTable: true,
      scale: true,
      fileName: uploadName,
      onProgress: reportProgress,
    });

    const resultText = extractAllResultsText(ocrSpaceResponse);
    if (!resultText.trim()) {
      throw new OcrSpaceError("OCR.space nie rozpoznał tekstu na żadnej stronie dokumentu.", "NO_TEXT");
    }

    reportProgress("analiza danych przez parser dokumentów", 92);
    let parsed = parser(resultText);

    // Faktura może zostać dodana z poziomu importu paragonu. Rozpoznaj ją po
    // jednoznacznych oznaczeniach faktury VAT i użyj danych fakturowych,
    // mapując je do pól formularza paragonu zgodnie z oczekiwanym widokiem.
    const isInvoiceInReceiptFlow =
      docType === "Paragon sklepowy" &&
      /faktura\\s+vat\\s+nr\\s+[a-z0-9/.-]+/i.test(resultText) &&
      /nip\\s*:?\\s*\\d{10}/i.test(resultText) &&
      /sprzedawca/i.test(resultText);

    if (isInvoiceInReceiptFlow) {
      const invoice = parseInvoiceDocument(resultText);
      const value = (key: string) => invoice.pola[key]?.value ?? null;
      const rawItems = Array.isArray(value("items")) ? value("items") : [];
      const grossItems = rawItems.map((item: any) => ({
        ...item,
        cena: Math.round(Number(item.cena || 0) * 1.23 * 100) / 100,
        wartość: Math.round(Number(item.wartość || 0) * 1.23 * 100) / 100,
        kategoria: "Inne",
        pewność: item.pewność || "średnia",
      }));
      const grossTotal = Number(value("brutto") ?? value("kwota") ?? 0);
      if (grossItems.length > 0 && grossTotal > 0) {
        const currentItemsTotal = grossItems.reduce((sum: number, item: any) => sum + item.wartość, 0);
        const roundingDifference = Math.round((grossTotal - currentItemsTotal) * 100) / 100;
        grossItems[grossItems.length - 1].wartość =
          Math.round((grossItems[grossItems.length - 1].wartość + roundingDifference) * 100) / 100;
      }

      const supplier = value("dostawca") || value("sprzedawca") || "";
      const issueDate = value("dataWystawienia") || value("data") || value("dataSprzedazy") || "";
      const dueDate = value("terminPłatności") || "";
      const invoiceNumber = value("numerFaktury") || value("numerDokumentu") || "";

      parsed = {
        ...invoice,
        typ: "Paragon sklepowy" as any,
        pola: {
          ...invoice.pola,
          sklep: { value: supplier, pewność: supplier ? "wysoka" : "niska" },
          data: { value: issueDate, pewność: issueDate ? "wysoka" : "niska" },
          suma: { value: grossTotal || null, pewność: grossTotal ? "wysoka" : "niska" },
          nip: { value: value("nip"), pewność: value("nip") ? "wysoka" : "niska" },
          płatność: { value: dueDate, pewność: dueDate ? "wysoka" : "niska" },
          numerDokumentu: { value: invoiceNumber, pewność: invoiceNumber ? "wysoka" : "niska" },
          description: { value: invoiceNumber, pewność: invoiceNumber ? "wysoka" : "niska" },
          items: { value: grossItems, pewność: grossItems.length ? "średnia" : "niska" },
        },
        wymagająUwagi: [
          ...(invoice.wymagająUwagi || []),
          ...(grossItems.length ? [] : ["pozycje faktury"]),
        ],
        surowyTekst: resultText,
      };
    }

    if (docType === "Paragon sklepowy" && !isInvoiceInReceiptFlow) {
      // Preferuj strukturę Overlay OCR.space: jej linie i współrzędne zachowują
      // powiązanie nazwy produktu z kolumnami ilości, ceny i wartości.
      const pages = ocrSpaceResponse.ParsedResults.map((page) => parseOcrSpaceOverlay(page));
      const overlayItems = pages.flatMap((page) => page.items);
      if (overlayItems.length > 0) {
        const getLast = (key: "sklep" | "nip" | "data" | "suma" | "metodaPłatności") => {
          for (let i = pages.length - 1; i >= 0; i--) {
            const value = pages[i].header[key];
            if (value !== null && value !== undefined && value !== "") return value;
          }
          return null;
        };
        const fallback = parsed.pola || {};
        const fallbackValue = (key: string) => fallback[key]?.value ?? null;
        const sklep = getLast("sklep") || fallbackValue("sklep");
        const nip = getLast("nip") || fallbackValue("nip");
        const data = getLast("data") || fallbackValue("data");
        const suma = getLast("suma");
        const platnosc = getLast("metodaPłatności") || fallbackValue("płatność");
        const sumaPozycji = overlayItems.reduce((sum, item) => sum + item.wartość, 0);
        const checks: Array<{ ok: boolean; message: string }> = [];
        const warnings = pages.flatMap((page) => page.needsReview);
        if (suma !== null && suma !== undefined) {
          const difference = Math.abs(sumaPozycji - Number(suma));
          const tolerance = Math.max(0.02, Number(suma) * 0.02);
          if (difference > tolerance) {
            checks.push({ ok: false, message: "Suma pozycji (" + sumaPozycji.toFixed(2) + " zł) różni się od sumy paragonu (" + Number(suma).toFixed(2) + " zł). Sprawdź pozycje." });
            warnings.push("sumę (niezgodność z pozycjami)");
          } else {
            checks.push({ ok: true, message: "Suma pozycji zgadza się z sumą paragonu (" + Number(suma).toFixed(2) + " zł)." });
          }
        }
        const confidence = (value: unknown) => value ? "wysoka" : "niska";
        parsed = {
          ...parsed,
          typ: "Paragon sklepowy" as any,
          pola: {
            ...fallback,
            sklep: { value: sklep, pewność: confidence(sklep) },
            nip: { value: nip, pewność: confidence(nip) },
            data: { value: data, pewność: confidence(data) },
            suma: { value: suma, pewność: confidence(suma) },
            płatność: { value: platnosc, pewność: confidence(platnosc) },
            items: {
              value: overlayItems.map((item) => ({
                nazwa: item.nazwa, ilość: item.ilość, jednostka: item.jednostka,
                cena: item.cena, wartość: item.wartość, kategoria: item.kategoria,
                pewność: item.pewność, surowyWiersz: item.surowyWiersz,
                needsReview: item.needsReview,
              })),
              pewność: overlayItems.every((item) => item.pewność === "wysoka") ? "wysoka" : "średnia",
            },
            checks: { value: checks, pewność: checks.length ? "wysoka" : "niska" },
          },
          wymagająUwagi: [...new Set([...(parsed.wymagająUwagi || []), ...warnings])],
          surowyTekst: resultText,
        };
      }
    }
    const review = [...(parsed.wymagająUwagi || [])];
    if (ocrSpaceResponse.ParsedResults.length > 1) {
      reportProgress(`połączono tekst z ${ocrSpaceResponse.ParsedResults.length} stron PDF`, 96);
    }

    return {
      index: fileIndex,
      file,
      dataUrl: files.find((entry) => entry.file === file)?.dataUrl || null,
      docType: docType!,
      ocrText: resultText,
      parserResult: {
        ...parsed,
        wymagająUwagi: review,
        surowyTekst: resultText,
      },
      status: "pending",
      ocrSpaceResponse,
      ocrSpaceStage: "gotowe",
      pdfPages: file.type === "application/pdf" ? ocrSpaceResponse.ParsedResults.length : undefined,
    };
  }, [docType, files]);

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

    for (let i = 0; i < imageFiles.length; i++) {
      const f = imageFiles[i];
      setCurrentIndex(i);

      try {
        const ocrDoc = await processFileWithOcrSpace(f.file, i, imageFiles.length, parser);
        newPending.push(ocrDoc);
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
  }, [docType, files, processFileWithOcrSpace]);

  const handleSaveDocument = useCallback(async (entry: any, docType: ImportDocumentType, aliasesToSave?: Partial<ProductAlias>[]) => {
    setSaving(true);
    try {
      let collection: string;
      switch (docType) {
        case "Paragon sklepowy": collection = "documents"; break;
        case "Faktura/rachunek": collection = "transactions"; break;
        case "Pasek wypłaty": collection = "transactions"; break;
        case "Gwarancja/dowód zakupu": collection = "documents"; break;
        case "Umowa": collection = "documents"; break;
        case "Kredyt/harmonogram rat": collection = "obligations"; break;
        case "Zakup internetowy": collection = "documents"; break;
      }

      // Komunikat o tym co zostanie wyłączone z obliczeń
      if (entry.status === "do_uzupelnienia" && entry._wymagaUzupełnienia) {
        setStatusText(`Rekord zapisany jako „do uzupełnienia”. Brakujące pola: ${entry._wymagaUzupełnienia.join(", ")} – wyłączony z budżetu i analizy.`);
      }

      // Nie zapisuj 내부 pól walidacji w bazie
      const { _wymagaUzupełnienia, _komunikatWalidacji, ...entryCzysty } = entry;

      await add(collection as any, entryCzysty);

      // Zapisz aliasy (poprawki OCR) jeśli użytkownik wyraził zgodę
      if (aliasesToSave && aliasesToSave.length > 0) {
        for (const a of aliasesToSave) {
          await add("aliases", a);
        }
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
      alert("Błąd zapisu: " + (err?.message || "nieznany błąd"));
    }
  }, [add, pending, currentIndex]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Import dokumentów</h2>
          <p className="text-[#8a8a8a] text-sm">
            Wybierz typ dokumentu, dodaj plik(i) (JPG, PNG, WEBP, PDF), rozpoznaj dokument przez OCR.space (zdjęcia i wielostronicowe PDF) i zweryfikuj przed zapisaniem.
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
          aliases={aliases}
          onSave={handleSaveDocument}
          saving={saving}
          ocrSpaceStage={ocrSpaceStage}
          ocrSpaceStageText={ocrSpaceStageText}
        />
      )}
    </div>
  );
}

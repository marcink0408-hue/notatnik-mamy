import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useData } from "@/data/DataContext";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { FileDropZone } from "@/components/import/FileDropZone";
import { VerificationForm } from "@/components/import/VerificationForm";
import { recognizeFile, classifyDocument, parseReceipt, type DocumentCategory, type OcrPageResult } from "@/services/ocr";
import { FileText, Scan, AlertCircle, CheckCircle2, Loader2, ArrowRight, Badge } from "lucide-react";

type ProcessStatus = "idle" | "reading" | "recognizing" | "ready" | "error";

const RECOGNIZE_SECTIONS: Record<DocumentCategory, { path: string; label: string }> = {
  Wydatek: { path: "/wydatki", label: "Wydatki" },
  Paragon: { path: "/paragony", label: "Paragony i dokumenty" },
  Dokument: { path: "/paragony?tab=documents", label: "Paragony i dokumenty (Dokumenty)" },
  Rachunek: { path: "/rachunki", label: "Rachunki" },
  Przychód: { path: "/przychody", label: "Przychody" },
  Oszczędność: { path: "/oszczednosci", label: "Oszczędności" },
  Dług: { path: "/dlugi", label: "Długi" },
};

export default function DocumentImport() {
  const { addRecord, setFileRecord } = useData();
  const navigate = useNavigate();

  const [file, setFile] = useState<File | null>(null);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<ProcessStatus>("idle");
  const [statusText, setStatusText] = useState("Wybierz lub przeciągnij plik do importu.");
  const [progress, setProgress] = useState(0);
  const [ocrResult, setOcrResult] = useState<OcrPageResult | null>(null);
  const [parsed, setParsed] = useState<any>(null);
  const [rawText, setRawText] = useState("");
  const [category, setCategory] = useState<DocumentCategory | null>(null);
  const [verificationOpen, setVerificationOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [keepAttachment, setKeepAttachment] = useState(true);
  const [lastSaved, setLastSaved] = useState<{ path: string; label: string } | null>(null);

  const onFilePrepared = useCallback((f: File | null, url: string | null, error: string | null) => {
    setFile(f || null);
    setDataUrl(url || null);
    if (error) {
      setStatus("error");
      setStatusText(error);
    } else {
      setStatus("idle");
      setStatusText(f ? "Plik gotowy. Wybierz sposób rozpoznania." : "Wybierz lub przeciągnij plik do importu.");
      setOcrResult(null);
      setParsed(null);
      setRawText("");
      setCategory(null);
    }
  }, []);

  const handleRemoveFile = useCallback(() => {
    setFile(null);
    setDataUrl(null);
    setStatus("idle");
    setStatusText("Wybierz lub przeciągnij plik do importu.");
    setOcrResult(null);
    setParsed(null);
    setRawText("");
    setCategory(null);
  }, []);

  const buildEntry = useCallback((cat: DocumentCategory, fields: Record<string, any>, fid: string): any => {
    const baseFile = {
      fileId: fid || "",
      fileName: file?.name || "",
      fileType: file?.type || "",
      fileSize: file?.size || 0,
    };
    switch (cat) {
      case "Wydatek":
        return {
          name: fields.name || "",
          amount: Number(fields.amount) || 0,
          date: fields.date || "",
          category: fields.expenseCategory || "Inne",
          description: fields.description || "",
          store: fields.store || "",
          ...baseFile,
        };
      case "Paragon":
        return {
          store: fields.store || "",
          date: fields.date || "",
          total: Number(fields.total) || 0,
          category: fields.receiptCategory || "Inne",
          items: fields.items || "",
          description: fields.description || "",
          ...baseFile,
        };
      case "Dokument":
        return {
          name: fields.name || "",
          type: fields.docType || "Inne",
          date: fields.date || "",
          amount: fields.amount ? Number(fields.amount) : undefined,
          category: fields.docCategory || "Inne",
          warrantyEnd: fields.warrantyEnd || "",
          description: fields.description || "",
          ...baseFile,
        };
      case "Rachunek":
        return {
          type: fields.billType || "Prąd",
          supplier: fields.supplier || "",
          amount: Number(fields.amount) || 0,
          date: fields.date || "",
          periodFrom: fields.periodFrom || "",
          periodTo: fields.periodTo || "",
          paymentDueDate: fields.paymentDueDate || "",
          category: fields.billCategory || "Rachunki i media",
          description: fields.description || "",
          ...baseFile,
        };
      case "Przychód":
        return {
          source: fields.source || "Wynagrodzenie",
          amount: Number(fields.amount) || 0,
          date: fields.date || "",
          category: fields.incomeCategory || "Wynagrodzenie",
          description: fields.description || "",
          ...baseFile,
        };
      case "Oszczędność":
        return {
          name: fields.name || "",
          targetAmount: Number(fields.targetAmount) || 0,
          savedAmount: Number(fields.savedAmount) || 0,
          targetDate: fields.targetDate || undefined,
          ...baseFile,
        };
      case "Dług":
        return {
          name: fields.name || "",
          creditor: fields.creditor || "",
          totalAmount: Number(fields.totalAmount) || 0,
          remainingAmount: Number(fields.remainingAmount) || 0,
          startDate: fields.startDate || undefined,
          plannedEndDate: fields.plannedEndDate || undefined,
          description: fields.description || "",
          payments: [],
          installments: [],
          ...baseFile,
        };
    }
    return {};
  }, [file]);
  const handleSaveFromImport = useCallback(
    ({ category: cat, fields, keepAttachment: keep }: { category: DocumentCategory; fields: Record<string, any>; keepAttachment: boolean }) => {
      setSaving(true);
      const collection: string = (() => {
        switch (cat) {
          case "Wydatek": return "expenses";
          case "Paragon": return "receipts";
          case "Dokument": return "documents";
          case "Rachunek": return "media";
          case "Przychód": return "income";
          case "Oszczędność": return "goals";
          case "Dług": return "debts";
        }
      })();

      const finish = (fid: string) => {
        const entry = buildEntry(cat, fields, fid);
        addRecord(collection, entry)
          .then(() => {
            setSaving(false);
            setVerificationOpen(false);
            setLastSaved(RECOGNIZE_SECTIONS[cat]);
            setFile(null);
            setDataUrl(null);
            setOcrResult(null);
            setParsed(null);
            setRawText("");
            setCategory(null);
            setStatus("idle");
            setStatusText("Rekord został zapisany. Możesz zaimportować kolejny dokument.");
          })
          .catch((err) => {
            setSaving(false);
            alert("Błąd zapisu rekordu: " + (err instanceof Error ? err.message : err));
          });
      };

      if (keep && file && dataUrl) {
        const newFileId = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
        setFileRecord(newFileId, file.name, file.type, file.size, dataUrl)
          .then(() => finish(newFileId))
          .catch((err) => {
            alert("Nie udało się załączyć pliku, ale rekord zostanie zapisany bez załącznika: " + (err instanceof Error ? err.message : err));
            finish("");
          });
      } else {
        finish("");
      }
    },
    [file, dataUrl, addRecord, setFileRecord, buildEntry]
  );

  const handleRecognize = useCallback(
    (mode: "ocr" | "pdf") => {
      if (!file) return;
      setStatus("recognizing");
      setProgress(0);
      setStatusText(mode === "ocr" ? "Rozpoznawanie tekstu (OCR)…" : "Odczyt PDF…");
      recognizeFile(file, {
        lang: "pol",
        forceOcr: mode === "ocr",
        onProgress: (p) => {
          setProgress(p.progress);
          if (p.status === "recognizing text") setStatusText("Rozpoznawanie tekstu…");
          else if (p.status === "loading...") setStatusText("Ładowanie modelu językowego…");
        },
      })
        .then((result) => {
          setRawText(result.text);
          setOcrResult(result);
          const classification = classifyDocument(result.text);
          setCategory(classification.category);
          let parsed: any = null;
          if (classification.category === "Paragon") {
            parsed = parseReceipt(result.text);
            setParsed(parsed);
          }
          setStatus("ready");
          setStatusText(result.source === "text-layer" ? "Odczytano warstwę tekstową PDF." : "Rozpoznanie zakończone. Sprawdź dane i zatwierdź.");
          setVerificationOpen(true);
        })
        .catch((err) => {
          setStatus("error");
          setStatusText(err instanceof Error ? err.message : "Błąd odczytu dokumentu.");
          setProgress(0);
        });
    },
    [file]
  );
  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Import dokumentów</h2>
          <p className="text-[#8a8a8a] text-sm">
            Wczytaj zdjęcie lub PDF, rozpoznaj treść (OCR lub warstwa tekstowa) i zapisz rekord w wybranej sekcji.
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
              {file && (
                <button onClick={handleRemoveFile} className="text-[10px] text-[#e61e1e] underline mt-1">
                  Wybierz inny plik
                </button>
              )}
            </div>
          )}
          {status === "ready" && ocrResult && (
            <div className="p-3 rounded-xl border border-[#22c55e]/30 bg-[#1f2a1f]/30">
              <div className="flex items-start gap-2 mb-2">
                <CheckCircle2 size={16} className="text-[#22c55e] shrink-0" />
                <span className="text-sm font-bold text-[#22c55e]">{statusText}</span>
              </div>
              <div className="text-xs text-[#8a8a8a]">
                {ocrResult.pages} strona(e) · źródło:{" "}
                {ocrResult.source === "text-layer" ? "warstwa tekstowa PDF" : "OCR (polski)"} · propozycja kategorii:{" "}
                <Badge variant="accent">{category}</Badge>
              </div>
            </div>
          )}
          {(status === "reading" || status === "recognizing") && (
            <div className="p-3 rounded-xl border border-[#e61e1e]/30 bg-[#2a1f1f]/40">
              <div className="flex items-start gap-2 mb-2">
                <Loader2 size={16} className="text-[#e61e1e] animate-spin shrink-0" />
                <span className="text-sm font-bold text-[#e61e1e]">{statusText}</span>
              </div>
              <ProgressBar value={progress} />
            </div>
          )}
          {status === "idle" && !file && (
            <EmptyState icon={<Scan size={32} strokeWidth={2} />} title="Brak pliku do rozpoznania" description="Wybierz plik z dysku lub przeciągnij go do strefy poniżej." />
          )}
          <FileDropZone onFilePrepared={onFilePrepared} onRemove={handleRemoveFile} file={file} dataUrl={dataUrl} />

          {file && status !== "recognizing" && status !== "error" && (
            <div className="flex gap-2">
              <Button variant="primary" onClick={() => handleRecognize("ocr")} disabled={status === "recognizing"}>
                <Scanner size={18} className="mr-2" /> Rozpoznaj OCR
              </Button>
              <Button
                variant="outline"
                onClick={() => handleRecognize("pdf")}
                disabled={status === "recognizing" || file.type !== "application/pdf"}
              >
                <FileText size={18} className="mr-2" /> Rozpoznaj PDF
              </Button>
            </div>
          )}
        </div>
      </Card>
      {lastSaved && (
        <div className="p-4 rounded-xl border border-[#22c55e]/30 bg-[#1f2a1f]/30 flex items-center justify-between">
          <div>
            <div className="text-[#22c55e] font-bold text-sm">Zapisano do sekcji {lastSaved.label}</div>
            <div className="text-[11px] text-[#8a8a8a]">Dane z załącznika trafiły do wybranej kolekcji w Firebase.</div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => navigate(lastSaved.path)}>
            Przejdź do sekcji <ArrowRight size={16} />
          </Button>
        </div>
      )}

      <VerificationForm
        isOpen={verificationOpen}
        onClose={() => setVerificationOpen(false)}
        category={category}
        parsed={parsed}
        rawText={rawText}
        file={file}
        dataUrl={dataUrl}
        keepAttachment={keepAttachment}
        onCategoryChange={setCategory}
        onKeepAttachmentChange={setKeepAttachment}
        onSave={handleSaveFromImport}
        saving={saving}
      />
    </div>
  );
}

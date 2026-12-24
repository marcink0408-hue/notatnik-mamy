import { useState, useCallback } from "react";
import { CloudUpload, FileText, Image, X, Loader2 } from "lucide-react";

const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp|pdf)$/i;
const DEFAULT_MAX_SIZE_MB = 12;

export interface MultiFileDropZoneProps {
  disabled?: boolean;
  onFilesPrepared: (files: Array<{ file: File; dataUrl: string | null; error: string | null }>) => void;
  onRemoveFile: (index: number) => void;
  files: Array<{ file: File; dataUrl: string | null; error: string | null }>;
}

function validateFile(file: File, maxSizeBytes: number): string | null {
  if (!file || file.size === 0) return "Plik jest pusty.";
  const isImage = file.type.startsWith("image/");
  const isPdf = file.type === "application/pdf";
  if (!isImage && !isPdf) return 'Nieprawidłowy format pliku: "' + file.name + '". Dozwolone: JPG, JPEG, PNG, WEBP, PDF.';
  if (!ALLOWED_EXTENSIONS.test(file.name)) return 'Nieprawidłowy format pliku: "' + file.name + '". Dozwolone: JPG, JPEG, PNG, WEBP, PDF.';
  if (file.size > maxSizeBytes) return 'Plik "' + file.name + '" jest zbyt duży. Maksymalnie ' + DEFAULT_MAX_SIZE_MB + ' MB.';
  return null;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Nie udało się odczytać pliku."));
    reader.readAsDataURL(file);
  });
}

export function MultiFileDropZone({ disabled, onFilesPrepared, onRemoveFile, files }: MultiFileDropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [readingIndex, setReadingIndex] = useState<number | null>(null);
  const maxSizeBytes = DEFAULT_MAX_SIZE_MB * 1024 * 1024;

  const openPicker = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    document.getElementById("multi-file-input")?.click();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const filesArr = Array.from(e.dataTransfer.files || []);
    processFiles(filesArr);
  }, []);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const filesArr = Array.from(e.target.files || []);
    processFiles(filesArr);
  }, []);

  const processFiles = useCallback((fileList: File[]) => {
    const results: Array<{ file: File; dataUrl: string | null; error: string | null }> = [];
    let pending = fileList.length;
    if (pending === 0) return;
    for (const file of fileList) {
      const validationError = validateFile(file, maxSizeBytes);
      if (validationError) {
        results.push({ file, dataUrl: null, error: validationError });
        pending--;
        if (pending === 0) onFilesPrepared([...files, ...results]);
        continue;
      }
      setReadingIndex(files.length + results.length);
      readFileAsDataUrl(file)
        .then((url) => {
          results.push({ file, dataUrl: url, error: null });
          pending--;
          if (pending === 0) onFilesPrepared([...files, ...results]);
          setReadingIndex(null);
        })
        .catch(() => {
          results.push({ file, dataUrl: null, error: "Nie udało się odczytać pliku." });
          pending--;
          if (pending === 0) onFilesPrepared([...files, ...results]);
          setReadingIndex(null);
        });
    }
  }, [files, onFilesPrepared]);

  const handleRemove = useCallback((e: React.MouseEvent, index: number) => {
    e.stopPropagation();
    onRemoveFile(index);
  }, [onRemoveFile]);

  const isImage = (f: File) => f.type.startsWith("image/");
  const isPdf = (f: File) => f.type === "application/pdf";

  return (
    <div className="w-full space-y-3" {...(disabled ? {} : { onDragOver: (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); }, onDragLeave: () => setIsDragging(false), onDrop: handleDrop })}>
      <label className="block text-xs font-bold text-[#8a8a8a] mb-1.5 uppercase tracking-wide">
        Załączniki (zdjęcia lub PDF)
      </label>

      {files.length > 0 ? (
        <div className="space-y-2">
          {files.map((f, idx) => (
            <div key={idx} className="relative inline-block w-32 h-32">
              {isImage(f.file) && f.dataUrl ? (
                <img src={f.dataUrl} alt="Podgląd" className="w-full h-full object-cover rounded-xl border-2 border-[#2a2a2a] shadow-lg" />
              ) : null}
              {isPdf(f.file) && f.dataUrl ? (
                <div className="w-full h-full rounded-xl border-2 border-[#2a2a2a] bg-[#1e1e1e] flex items-center justify-center">
                  <FileText className="w-8 h-8 text-[#8a8a8a]" />
                  <span className="text-[10px] text-[#8a8a8a] absolute bottom-1 left-1 bg-[#0a0a0a]/80 px-1">PDF</span>
                </div>
              ) : null}
              {!isImage(f.file) && !isPdf(f.file) ? (
                <div className="w-full h-full rounded-xl border-2 border-dashed border-[#2a2a2a] bg-[#1e1e1e] flex items-center justify-center">
                  <Image className="w-6 h-6 text-[#8a8a8a]" />
                </div>
              ) : null}
              <button onClick={(e) => handleRemove(e, idx)} className="absolute -top-2 -right-2 bg-[#e61e1e] text-white rounded-full w-6 h-6 flex items-center justify-center text-xs" aria-label="Usuń załącznik">
                <X size={12} />
              </button>
            </div>
          ))}
          <div className="text-xs text-[#8a8a8a] font-bold">{files.length} plik(i) gotowe do rozpoznania</div>
          {readingIndex !== null && (
            <div className="flex items-center gap-2 text-xs text-[#e61e1e]">
              <Loader2 className="w-3 h-3 animate-spin" /> Przetwarzanie pliku {readingIndex + 1} z {files.length}…
            </div>
          )}
          {files.some(f => f.error) && (
            <div className="text-xs text-[#ef4444] bg-[#2a1f1f]/40 border border-[#ef4444]/30 rounded-lg p-2">
              {files.filter(f => f.error).map(f => f.error).join(" · ")}
            </div>
          )}
        </div>
      ) : (
        <div
          className={`w-full flex flex-col items-center gap-2 px-6 py-8 rounded-xl border-2 transition-colors cursor-pointer ${isDragging ? "border-[#e61e1e] bg-[#2a1f1f]/40" : "border-dashed border-[#2a2a2a] bg-[#1e1e1e] hover:border-[#e61e1e] hover:bg-[#252525]"}`}
          onClick={openPicker}
        >
          {isDragging ? (
            <>
              <CloudUpload className="w-6 h-6 text-[#e61e1e]" />
              <span className="text-xs font-bold text-[#e61e1e]">Upuść pliki tutaj</span>
            </>
          ) : (
            <>
              <CloudUpload className="w-6 h-6 text-[#8a8a8a]" />
              <span>{disabled ? "Zablokowane" : "Wybierz pliki z dysku"}</span>
              <span className="text-[10px] text-[#8a8a8a]">JPG, JPEG, PNG, WEBP, PDF · do 12 MB · wielokrotny wybór</span>
            </>
          )}
        </div>
      )}

      <input id="multi-file-input" type="file" accept="image/*,application/pdf" multiple disabled={disabled} style={{ display: "none" }} onChange={handleChange} />
    </div>
  );
}
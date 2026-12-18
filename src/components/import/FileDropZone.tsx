import { useState, useRef, useCallback } from "react";
import { CloudUpload, Image, FileText, Loader2, X } from "lucide-react";

const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp|pdf)$/i;
const DEFAULT_MAX_SIZE_MB = 12;

export interface FileDropZoneProps {
  accept?: string;
  maxSizeMB?: number;
  disabled?: boolean;
  onFilePrepared?: (file: File, dataUrl: string | null, error: string | null) => void;
  onRemove?: () => void;
  file?: File | null;
  dataUrl?: string | null;
}

function validateFile(file: File, accept: string, maxSizeBytes: number): string | null {
  if (!file || file.size === 0) {
    return "Plik jest pusty lub nie mógł zostać odczytany.";
  }
  const acceptImages = accept.includes("image");
  const acceptPdf = accept.includes("pdf");
  const isImage = file.type.startsWith("image/");
  const isPdf = file.type === "application/pdf";
  if (!isImage && !isPdf) {
    return 'Nieprawidłowy format pliku: "' + file.name + '". Dozwolone: JPG, JPEG, PNG, WEBP, PDF.';
  }
  if ((isImage && !acceptImages) || (isPdf && !acceptPdf)) {
    return 'Plik "' + file.name + '" nie jest obsługiwany w tym polu.';
  }
  if (!ALLOWED_EXTENSIONS.test(file.name)) {
    return 'Nieprawidłowy format pliku: "' + file.name + '". Dozwolone: JPG, JPEG, PNG, WEBP, PDF.';
  }
  if (file.size > maxSizeBytes) {
    return 'Plik "' + file.name + '" jest zbyt duży (' + (file.size / 1024 / 1024).toFixed(1) + " MB). Maksymalnie " + maxSizeBytes / 1024 / 1024 + " MB.";
  }
  return null;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Nie udało się odczytać pliku."));
    reader.onabort = () => reject(new Error("Odczyt pliku został przerwany."));
    reader.readAsDataURL(file);
  });
}

export function FileDropZone({
  accept = "image/*,application/pdf",
  maxSizeMB = DEFAULT_MAX_SIZE_MB,
  disabled = false,
  onFilePrepared,
  onRemove,
  file: fileProp,
  dataUrl: dataUrlProp,
}: FileDropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const maxSizeBytes = maxSizeMB * 1024 * 1024;
  const activeFile = (fileProp || null);
  const isImage = activeFile?.type.startsWith("image/") ?? false;
  const isPdf = activeFile?.type === "application/pdf";
  const sizeKB = activeFile ? ((activeFile.size / 1024).toFixed(1) + " kB") : "";

  const openPicker = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    inputRef.current?.click();
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const files = Array.from(e.dataTransfer.files || []);
      if (!files.length) return;
      processFile(files[0]);
    },
    []
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      processFile(files[0]);
    },
    []
  );

  const processFile = (file: File) => {
    setError(null);
    const validationError = validateFile(file, accept, maxSizeBytes);
    if (validationError) {
      setError(validationError);
      onFilePrepared?.(file, null, validationError);
      return;
    }
    setReading(true);
    readFileAsDataUrl(file)
      .then((url) => {
        onFilePrepared?.(file, url, null);
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : "Nie udało się odczytać pliku.";
        setError(msg);
        onFilePrepared?.(file, null, msg);
      })
      .finally(() => setReading(false));
  };

  const handleRemove = useCallback((e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setError(null);
    onRemove?.();
  }, [onRemove]);

  const dragOverProps = disabled
    ? {}
    : {
        onDragOver: (e: React.DragEvent) => {
          e.preventDefault();
          setIsDragging(true);
        },
        onDragLeave: () => setIsDragging(false),
        onDrop: handleDrop,
      };

  return (
    <div className="w-full space-y-3" {...dragOverProps}>
      <label className="block text-xs font-bold text-[#8a8a8a] mb-1.5 uppercase tracking-wide">
        Załącznik (zdjęcie lub PDF)
      </label>

      {activeFile ? (
        <div className="w-full space-y-2">
          <div className="relative inline-block">
            {isImage && dataUrlProp ? (
              <img
                src={dataUrlProp}
                alt="Podgląd"
                className="w-32 h-32 object-cover rounded-xl border-2 border-[#2a2a2a] shadow-lg"
              />
            ) : null}
            {isPdf && dataUrlProp ? (
              <div className="w-32 h-32 rounded-xl border-2 border-[#2a2a2a] bg-[#1e1e1e] flex items-center justify-center">
                <embed src={dataUrlProp} type="application/pdf" className="w-full h-full object-contain rounded-xl" />
                <span className="text-[10px] text-[#8a8a8a] absolute bottom-1 left-1 bg-[#0a0a0a]/80 px-1">PDF</span>
              </div>
            ) : null}
            {!isImage && !isPdf ? (
              <div className="w-32 h-32 rounded-xl border-2 border-dashed border-[#2a2a2a] bg-[#1e1e1e] flex items-center justify-center">
                <FileText className="w-6 h-6 text-[#8a8a8a]" />
              </div>
            ) : null}
            <button onClick={handleRemove} className="absolute -top-2 -right-2 bg-[#e61e1e] text-white rounded-full w-6 h-6 flex items-center justify-center text-xs" aria-label="Usuń załącznik">
              <X size={12} />
            </button>
          </div>
          <div className="text-xs text-[#8a8a8a] font-bold">{activeFile.name} ({sizeKB})</div>
          {reading && (
            <div className="flex items-center gap-2 text-xs text-[#e61e1e]">
              <Loader2 className="w-3 h-3 animate-spin" /> Przetwarzanie pliku…
            </div>
          )}
          {error && (
            <div className="text-xs text-[#ef4444] bg-[#2a1f1f]/40 border border-[#ef4444]/30 rounded-lg p-2">{error}</div>
          )}
          <button onClick={handleRemove} className="text-xs text-[#ef4444] underline underline-offset-4 hover:text-white" aria-label="Usuń załącznik">
            Usuń załącznik i wybierz inny
          </button>
        </div>
      ) : (
        <div
          className={`
            w-full flex flex-col items-center gap-2 px-6 py-8 rounded-xl
            border-2 ${isDragging ? "border-[#e61e1e] bg-[#2a1f1f]/40" : "border-dashed border-[#2a2a2a] bg-[#1e1e1e] hover:border-[#e61e1e] hover:bg-[#252525]"}
            transition-colors cursor-pointer
          `}
          onClick={openPicker}
        >
          {isDragging ? (
            <>
              <CloudUpload className="w-6 h-6 text-[#e61e1e]" />
              <span className="text-xs font-bold text-[#e61e1e]">Upuść plik tutaj</span>
            </>
          ) : (
            <>
              {disabled ? <CloudUpload className="w-6 h-6 text-[#8a8a8a] opacity-50" /> : <CloudUpload className="w-6 h-6 text-[#8a8a8a]" />}
              <span>{disabled ? "Zablokowane" : "Wybierz plik z dysku"}</span>
              <span className="text-[10px] text-[#8a8a8a]">JPG, JPEG, PNG, WEBP, PDF · do 12 MB</span>
            </>
          )}
        </div>
      )}

      {error && !activeFile && (
        <div className="text-xs text-[#ef4444] bg-[#2a1f1f]/40 border border-[#ef4444]/30 rounded-lg p-2">{error}</div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        disabled={disabled}
        style={{ display: "none" }}
        onChange={handleChange}
      />
    </div>
  );
}


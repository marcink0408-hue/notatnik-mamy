import { useState, useCallback, useEffect, useRef } from "react";
import { CloudUpload, Image, FileText, Loader2, X } from "lucide-react";
import { cn } from "@/utils/cn";

export interface FileUploadProps {
  accept?: string;
  multiple?: boolean;
  capture?: boolean;
  maxSizeMB?: number;
  disabled?: boolean;
  label?: string;
  inputRef?: { current: HTMLInputElement | null };
  onSelect?: (files: File[]) => void;
  onFilePrepared?: (file: File, dataUrl: string | null, error: string | null) => void;
  onRemove?: () => void;
  selectedFile?: File | null;
}

const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp|pdf)$/i;
const DEFAULT_MAX_SIZE_MB = 10;

const ICONS: Record<string, React.ReactNode> = {
  image: <Image className="w-6 h-6" />,
  default: <CloudUpload className="w-6 h-6" />,
  document: <FileText className="w-6 h-6" />,
};

function validateFile(file: File, accept: string, maxSizeBytes: number): string | null {
  if (!file || file.size === 0) {
    return "Plik jest pusty lub nie mógł zostać odczytany.";
  }

  const acceptImages = accept.includes("image");
  const acceptPdf = accept.includes("pdf");
  const isImage = file.type.startsWith("image/");
  const isPdf = file.type === "application/pdf";
  if ((isImage && !acceptImages) || (isPdf && !acceptPdf) || (!isImage && !isPdf)) {

  if (!ALLOWED_EXTENSIONS.test(file.name)) {
    return 'Nieprawidłowy format pliku: "' + file.name + '". Dozwolone: JPG, JPEG, PNG, WEBP, PDF.';
  }

  if (file.size > maxSizeBytes) {
    return 'Plik "' + file.name + '" jest zbyt duży (' + (file.size / 1024 / 1024).toFixed(1) + ' MB). Maksymalnie ' + (maxSizeBytes / 1024 / 1024) + ' MB.';
  }

  }
  return null;
}

function readFileAsDataUrl(file: File): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string | null);
    reader.onerror = () => reject(new Error("Nie udało się odczytać pliku."));
    reader.onabort = () => reject(new Error("Odczyt pliku został przerwany."));
    reader.readAsDataURL(file);
  });
}

export function FileUpload({
  accept = "image/*,application/pdf",
  multiple = false,
  capture,
  maxSizeMB = DEFAULT_MAX_SIZE_MB,
  disabled = false,
  label = "Wybierz plik",
  inputRef: inputRefProp,
  onSelect,
  onFilePrepared,
  onRemove,
  selectedFile: selectedFileProp,
}: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!inputRefProp) return;
    (inputRefProp as { current: HTMLInputElement | null }).current = inputRef.current;
    return () => {
      (inputRefProp as { current: HTMLInputElement | null }).current = null;
    };
  }, [inputRefProp]);

  useEffect(() => {
    if (!selectedFileProp && picked) {
      reset();
    }
  }, [selectedFileProp, picked]);

  const reset = useCallback(() => {
    setPicked(null);
    setPreview(null);
    setReading(false);
    setError(null);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }, []);

  const maxSizeBytes = maxSizeMB * 1024 * 1024;

  const openPicker = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    inputRef.current?.click();
  }, []);

  const handleChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const file = files[0];

    const validationError = validateFile(file, accept, maxSizeBytes);
    if (validationError) {
      setError(validationError);
      setPicked(null);
      setPreview(null);
      setReading(false);
      if (inputRef.current) inputRef.current.value = "";
      onFilePrepared?.(file, null, validationError);
      return;
    }

    setError(null);
    setPicked(file);
    setReading(true);

    try {
      const url = await readFileAsDataUrl(file);
      setPreview(url);
      onSelect?.([file]);
      onFilePrepared?.(file, url, null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Nie udało się odczytać pliku.";
      setError(msg);
      setPicked(null);
      setPreview(null);
      onFilePrepared?.(file, null, msg);
    } finally {
      setReading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }, [accept, maxSizeBytes, onSelect, onFilePrepared]);

  const handleRemove = useCallback((e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    reset();
    onRemove?.();
  }, [reset, onRemove]);

  const isImage = picked?.type.startsWith("image/") ?? false;
  const isPdf = picked?.type === "application/pdf";
  const sizeKB = picked ? ((picked.size / 1024).toFixed(1) + " kB") : "";
  const activeFile = (picked || selectedFileProp) ?? null;

  const type = accept.includes("image") ? "image" : accept.includes("pdf") ? "document" : "default";

  return (
    <div className="w-full space-y-3">
      <label className="block text-xs font-bold text-[#8a8a8a] mb-1 uppercase tracking-wide">{label}</label>

      {activeFile ? (
        <div className="w-full space-y-2">
          <div className="relative inline-block">
            {isImage && preview ? (
              <img src={preview} alt="Podgląd" className="w-32 h-32 object-cover rounded-xl border-2 border-[#2a2a2a] shadow-lg" />
            ) : null}
            {isPdf && preview ? (
              <div className="w-32 h-32 rounded-xl border-2 border-[#2a2a2a] bg-[#1e1e1e] flex items-center justify-center">
                <embed src={preview} type="application/pdf" className="w-full h-full object-contain rounded-xl" />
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
          <button onClick={handleRemove} className="text-xs text-[#ef4444] underline underline-offset-4 hover:text-white" aria-label="Usuń załącznik przed zapisaniem">
            Usuń załącznik
          </button>
        </div>
      ) : (
        <>
          <button onClick={openPicker} disabled={disabled} className={cn("w-full flex flex-col items-center gap-2 px-6 py-4 rounded-xl border-2 border-dashed border-[#2a2a2a] bg-[#1e1e1e] hover:border-[#e61e1e] hover:bg-[#252525] transition-colors cursor-pointer text-[#8a8a8a] font-bold", disabled && "opacity-50 cursor-not-allowed")}>
            {ICONS[type]}
            <span>{label}</span>
            {disabled ? <span className="text-[10px] text-[#8a8a8a]">(zablokowane)</span> : null}
          </button>
          {error && (
            <div className="text-xs text-[#ef4444] bg-[#2a1f1f]/40 border border-[#ef4444]/30 rounded-lg p-2">{error}</div>
          )}
        </>
      )}

      <input ref={inputRef} type="file" accept={accept} multiple={multiple} {...(capture ? { capture: "environment" } : {})} disabled={disabled} style={{ display: "none" }} onChange={handleChange} />
    </div>
  );
}

export default FileUpload;

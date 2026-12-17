import { useState, useCallback } from "react";
import { CloudUpload, Image, FileText } from "lucide-react";
import { cn } from "@/utils/cn";

export interface FileUploadProps {
  accept?: string;
  onSelect: (file: File) => void;
  onFilePrepared?: (file: File, dataUrl: string | null) => void;
  onRemove?: () => void;
  selectedFile?: File | null;
  label?: string;
  capture?: boolean;
}

const ICONS: Record<string, React.ReactNode> = {
  image: <Image className="w-6 h-6" />,
  default: <CloudUpload className="w-6 h-6" />,
  document: <FileText className="w-6 h-6" />,
};

export function FileUpload({ accept = "image/*,application/pdf", onSelect, onFilePrepared, onRemove, selectedFile, label = "Wybierz plik", capture }: FileUploadProps) {
  const [preview, setPreview] = useState<string | null>(null);

  const readFileAsDataUrl = useCallback((file: File): Promise<string | null> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string | null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }, []);

  const handleChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onSelect(file);

    let dataUrl: string | null = null;
    if (file.type.startsWith("image/")) {
      dataUrl = await readFileAsDataUrl(file);
      setPreview(dataUrl);
    } else {
      dataUrl = await readFileAsDataUrl(file);
      setPreview(null);
    }

    onFilePrepared?.(file, dataUrl);
  }, [onSelect, onFilePrepared, readFileAsDataUrl]);

  const type = accept.includes("image") ? "image" : accept.includes("pdf") ? "document" : "default";
  const sizeKB = selectedFile ? ((selectedFile.size / 1024).toFixed(1) + " kB") : "";

  return (
    <div className="w-full space-y-3">
      <label className="block text-xs font-bold text-[#8a8a8a] mb-1 uppercase tracking-wide">{label}</label>
      {selectedFile && preview ? (
        <>
          <div className="relative inline-block">
            <img src={preview} alt="Podgląd" className="w-32 h-32 object-cover rounded-xl border-2 border-[#2a2a2a] shadow-lg" />
            <button onClick={(e) => { e.stopPropagation(); setPreview(null); onRemove?.(); }} className="absolute -top-2 -right-2 bg-[#e61e1e] text-white rounded-full w-6 h-6 flex items-center justify-center text-xs" aria-label="Usuń załącznik">×</button>
          </div>
          <div className="text-xs text-[#8a8a8a] font-bold">{selectedFile.name} ({sizeKB})</div>
        </>
      ) : (
        <button onClick={(e) => { e.preventDefault(); const input = e.currentTarget.querySelector('input[type="file"]'); input?.click(); }} className={cn("w-full flex flex-col items-center gap-2 px-6 py-4 rounded-xl border-2 border-dashed border-[#2a2a2a] bg-[#1e1e1e] hover:border-[#e61e1e] hover:bg-[#252525] transition-colors cursor-pointer text-[#8a8a8a] font-bold")}>
          {ICONS[type]}
          <span>{label}</span>
          <input type="file" accept={accept} style={{ display: "none" }} onChange={handleChange} {...(capture ? { capture: "environment" } : {})} />
        </button>
      )}
    </div>
  );
}

export default FileUpload;

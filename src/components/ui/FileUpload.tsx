import { useState, useCallback } from "react";
import { CloudUpload, Image, FileText } from "lucide-react";
import { cn } from "@/utils/cn";

export interface FileUploadProps {
  accept?: string;
  onSelect: (file: File) => void;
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

export default function FileUpload({
  accept = "image/*,application/pdf",
  onSelect,
  onRemove,
  selectedFile,
  label = "Wybierz plik",
  capture,
}: FileUploadProps) {
  const [preview, setPreview] = useState<string | null>(null);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      onSelect(file);
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onload = (ev) => setPreview(ev.target?.result as string | null);
        reader.readAsDataURL(file);
      } else {
        setPreview(null);
      }
    },
    [onSelect]
  );

  const type = accept.includes("image") ? "image" : accept.includes("pdf") ? "document" : "default";

  const sizeKB = selectedFile ? ((selectedFile.size / 1024).toFixed(1) + " kB") : "";

  return (
    <div className="w-full space-y-3">
      <label className="block text-xs font-head font-bold text-[#8E6BC2] mb-1 uppercase tracking-wide">
        {label}
      </label>

      {selectedFile && preview ? (
        <>
          <div className="relative inline-block">
            <img
              src={preview}
              alt="Podgląd"
              className="w-32 h-32 object-cover rounded-xl border-2 border-[#FFD599] shadow-lg"
            />
            <button
              onClick={(e) => {
                e.stopPropagation();
                setPreview(null);
                onRemove?.();
              }}
              className="absolute -top-2 -right-2 bg-[#EF4444] text-white rounded-full w-6 h-6 flex items-center justify-center text-xs"
              aria-label="Usuń załącznik"
            >
              ×
            </button>
          </div>
          <div className="text-xs text-[#8E6BC2] font-head">
            {selectedFile.name} ({sizeKB})
          </div>
        </>
      ) : (
        <button
          onClick={(e) => {
            e.preventDefault();
            const input = e.currentTarget.querySelector('input[type="file"]');
            input?.click();
          }}
          className={cn(
            "w-full flex flex-col items-center gap-2 px-6 py-4 rounded-xl border-2 border-dashed border-[#FFD599] bg-[#FFF8E1] hover:border-[#5B2C8E] hover:bg-[#F0E6FF] transition-colors cursor-pointer text-[#8E6BC2] font-head font-medium"
          )}
        >
          {ICONS[type]}
          <span>{label}</span>
          <input
            type="file"
            accept={accept}
            style={{ display: "none" }}
            onChange={handleChange}
            {...(capture ? { capture: "environment" } : {})}
          />
        </button>
      )}
    </div>
  );
}

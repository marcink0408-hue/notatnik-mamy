import { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "@/utils/cn";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export default function Modal({
  isOpen,
  onClose,
  title,
  children,
}: ModalProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className={cn(
          "bg-white rounded-3xl border-4 border-[#F8BBD0] shadow-[0_20px_40px_rgba(0,0,0,0.25)] max-w-lg w-full max-h-[85vh] overflow-y-auto animate-[modalOpen_0.25s_ease]",
          cn
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <div className="bg-gradient-to-r from-[#F8BBD0] to-[#F48FB1] px-6 py-4 rounded-t-3xl flex items-center justify-between">
            <h3 className="font-head font-black text-[#880E4F] text-lg flex items-center gap-2">
              {title}
            </h3>
            <button
              onClick={onClose}
              className="text-[#880E4F] text-2xl font-bold"
              aria-label="Zamknij"
            >
              <X size={24} />
            </button>
          </div>
        )}
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

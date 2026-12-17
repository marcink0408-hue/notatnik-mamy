import { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "@/utils/cn";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export function Modal({ isOpen, onClose, title, children }: ModalProps) {
  useEffect(() => {
    if (isOpen) document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="bg-[#141414] rounded-2xl border border-[#2a2a2a] shadow-[0_20px_40px_rgba(0,0,0,0.4)] max-w-lg w-full max-h-[85vh] overflow-y-auto animate-[modalOpen_0.25s_ease]" onClick={(e) => e.stopPropagation()}>
        {title && (
          <div className="bg-[#1e1e1e] border-b border-[#2a2a2a] px-6 py-4 rounded-t-xl flex items-center justify-between">
            <h3 className="font-bold text-[#eaeaea] text-lg flex items-center gap-2">{title}</h3>
            <button onClick={onClose} className="text-[#8a8a8a] text-2xl font-bold hover:text-white" aria-label="Zamknij">
              <X size={24} />
            </button>
          </div>
        )}
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export default Modal;
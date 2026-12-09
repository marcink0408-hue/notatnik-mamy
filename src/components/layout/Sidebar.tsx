import { useState } from "react";
import { NavLink } from "react-router-dom";
import { X } from "lucide-react";
import { cn } from "@/utils/cn";

const NAV_ITEMS = [
  { path: "/", label: "Pulpit", icon: "home" },
  { path: "/notatnik", label: "Notatnik", icon: "note" },
  { path: "/paragony", label: "Paragony", icon: "receipt" },
  { path: "/dokumenty", label: "Dokumenty", icon: "file" },
  { path: "/media", label: "Media", icon: "bolt" },
  { path: "/przychody", label: "Przychody", icon: "piggy" },
  { path: "/podsumowanie", label: "Podsumowanie", icon: "pie" },
];

function Icon({ name, className }: { name: string; className?: string }) {
  const svgMap: Record<string, string> = {
    home: `<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>`,
    note: `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>`,
    receipt: `<path d="M4 2v20l2-1 5 5 5-5 2 1V2l-5-5-5 5-2-1z"/>`,
    file: `<path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/>`,
    bolt: `<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>`,
    piggy: `<path d="M21 15c0 2-2 4-4 4H9c-2 0-4-2-4-4V5c0-2 2-4 4-4h3c1.1 0 2 .9 2 2v1c0 .3-.1.5-.3.7l-1.2 1.4c-.2.2-.4.3-.7.3H9c-.6 0-1 .4-1 1v3c0 .6.4 1 1 1h5c.6 0 1-.4 1-1V7c0-1.1.9-2 2-2h1c1.1 0 2 .9 2 2v2c0 1.1-.9 2-2 2z"/>`,
    pie: `<path d="M21.21 8.21A4 4 0 0 1 18.41 2A10.01 10.01 0 0 0 4 12c0 .78.09 1.53.21 2.21A10 10 0 0 0 20 12a4 4 0 0 1-8.79-3.79"/><line x1="16" y1="8" x2="8" y2="16"/><line x1="12" y1="12" x2="16" y2="16"/><line x1="12" y1="12" x2="8" y2="8"/><line x1="12" y1="12" x2="16" y2="8"/><line x1="12" y1="12" x2="8" y2="16"/>`,
  };
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      dangerouslySetInnerHTML={{ __html: svgMap[name] || "" }}
    />
  );
}

export default function Sidebar({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <aside
        className="fixed inset-y-0 left-0 z-50 w-72 bg-[#F3E8FF] border-r-3 border-[#D8B4FE] shadow-2xl transform transition-transform duration-300 translate-x-0"
        aria-label="Nawigacja"
      >
        <div className="p-6 border-b border-[#D8B4FE]">
          <div className="flex items-center gap-3 mb-4">
            <img
              src="/notatnik-mamy/apple-touch-icon.png"
              alt="Logo"
              className="w-8 h-8 rounded-lg"
            />
            <span className="font-head font-bold text-[#5B2C8E] text-sm">Notatnik Mamy</span>
          </div>
          <button
            onClick={onClose}
            className="text-[#8E6BC2] hover:text-[#5B2C8E] text-2xl font-bold"
          >
            <X size={24} />
          </button>
        </div>
        <nav className="p-4 space-y-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/"}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl font-head font-bold text-sm transition-all",
                  isActive
                    ? "bg-[#5B2C8E] text-[#FFD700] shadow-[0_4px_0_#4A2270]"
                    : "text-[#5B2C8E] hover:bg-[#E1BEE7] hover:text-[#4A2270]"
                )
              }
            >
              <Icon name={item.icon} className="w-5 h-5" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}

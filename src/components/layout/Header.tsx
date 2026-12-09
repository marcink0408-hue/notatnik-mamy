import { User, LogOut, Bars3 } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { NavLink } from "react-router-dom";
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

export default function Header({ onLogout }: { onLogout: () => void }) {
  const { user } = useAuth();

  return (
    <header className="relative bg-gradient-to-br from-[#6A1B9A] to-[#5B2C8E] px-6 py-4 text-[#FFD700] shadow-[0_10px_0_#3A1862]">
      <div className="flex items-center gap-4 mb-3">
        <button className="p-2 rounded-lg hover:bg-white/20 transition-colors text-white" aria-label="Menu">
          <Bars3 className="w-6 h-6" />
        </button>
        <img
          src="/notatnik-mamy/notes.png"
          alt="Notatnik Mamy"
          className="w-10 h-10 rounded-xl border-2 border-[#FFD700] shadow-lg"
        />
        <div>
          <h1 className="font-head font-black text-xl text-shadow-[2px_2px_0_#000] leading-tight">
            Notatnik Mamy
          </h1>
          <p className="text-xs opacity-80 mt-0.5">
            notatki · paragony · dokumenty · media · przychody
          </p>
        </div>
        <div className="absolute -top-2 -left-2 w-6 h-6 bg-[#E91E63] rounded-full flex items-center justify-center">
          <span className="text-[10px] font-black">!</span>
        </div>
      </div>

      <nav className="hidden md:flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/"}
            className={({ isActive }) =>
              cn(
                "px-4 py-2 rounded-xl font-head font-bold text-sm whitespace-nowrap transition-all",
                isActive
                  ? "bg-[#5B2C8E] text-[#FFD700] shadow-[0_4px_0_#4A2270]"
                  : "text-[#FFD700]/80 hover:bg-white/10 hover:text-white"
              )
            }
          >
            <Icon name={item.icon} className="w-5 h-5" />
            <span className="ml-2 hidden md:inline">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="flex items-center gap-3 mt-3 pt-3 border-t border-[#7B1FA2]/30">
        <div className="text-xs font-head text-[#C49DD9]">
          {user?.displayName || "Użytkownik"}
        </div>
        <button
          onClick={onLogout}
          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#FF6B6B] to-[#EE5A6F] text-white text-xs font-head font-bold shadow-[0_4px_0_#D63031] active:shadow-[0_2px_0_#D63031] hover:scale-105 transition-transform"
        >
          <LogOut className="w-4 h-4 mr-1" /> Wyloguj
        </button>
      </div>
    </header>
  );
}


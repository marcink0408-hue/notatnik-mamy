import { User, LogOut, Menu } from "lucide-react";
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
  { path: "/budzet", label: "Budżet", icon: "credit-card" },
  { path: "/dlugi", label: "Długi", icon: "tag" },
  { path: "/gwarancje", label: "Gwarancje", icon: "shield" },
  { path: "/umowy-kredyty", label: "Umowy i kredyty", icon: "file-text" },
  { path: "/bank-reguly", label: "Reguły bankowe", icon: "banknote" },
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
    "credit-card": `<rect x="1" y="4" width="18" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/>`,
    tag: `<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 16l1.6-1.6a2 2 0 0 1 0-2.83l7.17-7.17a2 2 0 0 1 2.83 0l11.31 11.31a2 2 0 0 1 0 2.83z"/><path d="M7 7L3 11l6.28 6.28a2 2 0 0 0 2.83 0L21 11z"/>`,
    shield: `<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>`,
    "file-text": `<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="14" y1="15" x2="14" y2="15"/>`,
    banknote: `<rect x="2" y="6" width="20" height="12" rx="2" ry="2"/><line x1="2" y1="10" x2="22" y2="10"/><line x1="2" y1="14" x2="22" y2="14"/><circle cx="12" cy="10" r="2"/>`,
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
    <header className="app-topbar px-md">
      <div className="flex items-center gap-sm flex-wrap">
        <button className="btn btn-ghost btn-sm" aria-label="Menu" aria-expanded="false">
          <Menu className="w-5 h-5" />
        </button>
        <img
          src="/notatnik-mamy/notes.png"
          alt="MARCIN DOM"
          className="w-9 h-9 rounded-lg border border-border shadow-card"
        />
        <div>
          <h1 className="font-head font-semibold text-base tracking-tight leading-tight">
            MARCIN DOM
          </h1>
          <p className="text-xs text-muted mt-xs">
            notatki · paragony · dokumenty · media · przychody
          </p>
        </div>
      </div>

      <nav className="hidden md:flex gap-sm overflow-x-auto">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/"}
            className={({ isActive }) =>
              cn(
                "sidebar-item font-medium text-sm whitespace-nowrap",
                isActive ? "sidebar-item active" : "sidebar-item"
              )
            }
          >
            <Icon name={item.icon} className="icon-sm" />
            <span className="ml-xs hidden sm:inline">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="flex items-center gap-sm ml-auto">
        <span className="text-xs text-muted hidden sm:inline">
          {user?.displayName || user?.email || "Użytkownik"}
        </span>
        <button
          onClick={onLogout}
          className="btn btn-outline btn-sm"
          aria-label="Wyloguj z ekosystemu"
        >
          <LogOut className="w-4 h-4 mr-xs" /> Wyloguj
        </button>
      </div>
    </header>
  );
}


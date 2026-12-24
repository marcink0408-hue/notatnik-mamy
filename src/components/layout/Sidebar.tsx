import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  CreditCard,
  FileText,
  Receipt,
  TrendingUp,
  PiggyBank,
  MinusCircle,
  BarChart2,
  Calendar,
  Scan,
  Save,
  Archive,
  ShieldAlert,
  Clock,
  Users,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/utils/cn";
import { NAV_ITEMS } from "@/config/appConfig";

const ICONS: Record<string, React.ReactNode> = {
  "layout-dashboard": <LayoutDashboard size={20} />,
  "credit-card": <CreditCard size={20} />,
  "file-text": <FileText size={20} />,
  receipt: <Receipt size={20} />,
  "trending-up": <TrendingUp size={20} />,
  "piggy-bank": <PiggyBank size={20} />,
  "minus-circle": <MinusCircle size={20} />,
  "bar-chart-2": <BarChart2 size={20} />,
  calendar: <Calendar size={20} />,
  scan: <Scan size={20} />,
  save: <Save size={20} />,
  archive: <Archive size={20} />,
  "shield-alert": <ShieldAlert size={20} />,
  clock: <Clock size={20} />,
  users: <Users size={20} />,
  "alert-circle": <AlertCircle size={20} />,
};

export default function Sidebar({
  isOpen,
  onClose,
  disableBackdrop,
}: {
  isOpen: boolean;
  onClose: () => void;
  disableBackdrop?: boolean;
}) {
  if (!isOpen) return null;

  return (
    <>
      {!disableBackdrop && (
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      )}
      <aside className="fixed inset-y-0 left-0 z-50 w-64 bg-[#0a0a0a] border-r border-[#2a2a2a] shadow-2xl transform transition-transform duration-300">
        <div className="p-6 border-b border-[#2a2a2a]">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded bg-[#e61e1e] flex items-center justify-center">
              <span className="text-white font-bold text-xs">N</span>
            </div>
            <span className="font-bold text-[#eaeaea] text-sm">NOTATNIK</span>
          </div>
        </div>
        <nav className="p-4 space-y-1 overflow-y-auto h-[calc(100dvh-105px)] pb-8">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/"}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all",
                  isActive
                    ? "bg-[#e61e1e] text-white shadow-[0_4px_0_#7a0f0f]"
                    : "text-[#8a8a8a] hover:bg-[#141414] hover:text-white hover:border hover:border-[#e61e1e]/30 border-transparent"
                )
              }
            >
              {ICONS[item.icon]}
              <span>{item.label}</span>
            </NavLink>
          ))}
          <div className="mt-6 pt-4 border-t border-[#2a2a2a]">
            <NavLink
              to="/ustawienia"
              onClick={onClose}
              className="flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm text-[#8a8a8a] hover:text-white hover:bg-[#141414]"
            >
              <Save size={20} />
              <span>Ustawienia</span>
            </NavLink>
          </div>
        </nav>
      </aside>
    </>
  );
}
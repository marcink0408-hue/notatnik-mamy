import { NavLink } from "react-router-dom";
import { LayoutDashboard, CreditCard, FileText, Receipt, TrendingUp, PiggyBank, MinusCircle, BarChart2, Calendar, Scan } from "lucide-react";
import { cn } from "@/utils/cn";
import { NAV_ITEMS } from "@/config/appConfig";

const ICONS: Record<string, React.ReactNode> = {
  "layout-dashboard": <LayoutDashboard size={18} />,
  "credit-card": <CreditCard size={18} />,
  "file-text": <FileText size={18} />,
  receipt: <Receipt size={18} />,
  "trending-up": <TrendingUp size={18} />,
  "piggy-bank": <PiggyBank size={18} />,
  "minus-circle": <MinusCircle size={18} />,
  "bar-chart-2": <BarChart2 size={18} />,
  calendar: <Calendar size={18} />,
  scan: <Scan size={18} />,
};

export default function TopBar() {
  return (
    <header className="sticky top-0 z-30 bg-[#0a0a0a]/95 backdrop-blur-md border-b border-[#2a2a2a]">
      <div className="flex items-center justify-between px-6 py-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-[#e61e1e] flex items-center justify-center flex-shrink-0">
            <span className="text-white font-bold text-xs">N</span>
          </div>
          <div>
            <h1 className="font-black text-[#eaeaea] text-lg tracking-tight">NOTATNIK</h1>
            <p className="text-[10px] text-[#8a8a8a] font-bold uppercase">Domowy panel finansowy</p>
          </div>
        </div>

        <nav className="hidden md:flex gap-1 overflow-x-auto">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/"}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2 px-3 py-2 rounded-lg font-bold text-xs transition-all whitespace-nowrap",
                  isActive
                    ? "bg-[#e61e1e] text-white shadow-[0_3px_0_#7a0f0f]"
                    : "text-[#8a8a8a] hover:bg-[#141414] hover:text-white hover:border hover:border-[#e61e1e]/30 border-transparent"
                )
              }
            >
              {ICONS[item.icon]}
              <span className="ml-1">{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
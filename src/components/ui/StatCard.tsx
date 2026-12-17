import { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

export function StatCard({ value, label, icon, change, className, ...props }: { value: string | number; label: string; icon: React.ReactNode; change?: string; className?: string; } & HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("rounded-2xl border border-[#2a2a2a] bg-[#141414] p-5 text-center transition-all hover:-translate-y-1 shadow-[0_6px_0_#000000]", className)} {...props}>
      <div className="w-10 h-10 rounded-xl bg-[#1e1e1e] flex items-center justify-center mx-auto mb-3 shadow-[0_4px_0_#000000] border border-[#2a2a2a]">{icon}</div>
      <div className="text-[#eaeaea] font-bold text-2xl mb-1">{value}</div>
      <div className="text-[#8a8a8a] font-bold text-xs uppercase tracking-wide">{label}</div>
      {change && <div className={"mt-1 text-xs font-bold " + (change.startsWith("-") ? "text-[#ef4444]" : "text-[#22c55e]")}>{change}</div>}
    </div>
  );
}

export default StatCard;
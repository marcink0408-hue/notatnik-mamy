import { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

const variants: Record<string, string> = {
  default: "bg-[#1e1e1e] text-[#e61e1e] border border-[#2a2a2a]",
  expense: "bg-[#2a1f1f] text-[#ef4444] border border-[#3a2a2a]",
  income: "bg-[#1f2a1f] text-[#22c55e] border border-[#2a3a2a]",
  document: "bg-[#1f2a2a] text-[#22c55e] border border-[#2a3a3a]",
  accent: "bg-[#e61e1e] text-white",
};

export function Badge({ children, variant = "default", className, ...props }: { children: React.ReactNode; variant?: keyof typeof variants; className?: string; } & HTMLAttributes<HTMLSpanElement>) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-3 py-1 text-xs font-bold", variants[variant], className)} {...props}>
      {children}
    </span>
  );
}

export default Badge;
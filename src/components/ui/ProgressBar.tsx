import { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

export interface ProgressBarProps extends HTMLAttributes<HTMLDivElement> {
  value: number; // 0-100
  label?: string;
  showValue?: boolean;
  color?: "accent" | "success" | "warning" | "error";
}

const colors: Record<string, string> = {
  accent: "bg-gradient-to-r from-[#e61e1e] to-[#b91515]",
  success: "bg-[#22c55e]",
  warning: "bg-[#f59e0b]",
  error: "bg-[#ef4444]",
};

export function ProgressBar({
  value,
  label,
  showValue = true,
  color = "accent",
  className,
  ...props
}: ProgressBarProps) {
  const clamped = Math.min(Math.max(value, 0), 100);
  return (
    <div className={cn("w-full", className)} {...props}>
      {label && (
        <div className="flex justify-between mb-1.5 text-xs font-bold">
          <span className="text-[#eaeaea]">{label}</span>
          {showValue && <span className="text-[#8a8a8a]">{clamped.toFixed(0)}%</span>}
        </div>
      )}
      <div className="w-full bg-[#1e1e1e] rounded-full h-2.5 border border-[#2a2a2a] overflow-hidden shadow-[0_2px_0_#000000]">
        <div
          className={cn("h-full transition-all duration-500 ease-out", colors[color])}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

export default ProgressBar;
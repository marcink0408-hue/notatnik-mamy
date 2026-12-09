import { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

export default function StatCard({
  value,
  label,
  icon,
  className,
  ...props
}: {
  value: string | number;
  label: string;
  icon: React.ReactNode;
  className?: string;
} & HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "bg-[#FFF8E1] rounded-xl border border-[#FFD599] p-4 text-center shadow-[0_4px_0_#FFD599]",
        className
      )}
      {...props}
    >
      <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center mx-auto mb-3 shadow-[0_4px_0_#FFD599]">
        {icon}
      </div>
      <div className="text-[#5B2C8E] font-head font-black text-lg">{value}</div>
      <div className="text-[#8E6BC2] font-head font-semibold text-xs uppercase tracking-wide">
        {label}
      </div>
    </div>
  );
}

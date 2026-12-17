import { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

export interface ChartCardProps extends HTMLAttributes<HTMLDivElement> {
  title: string;
  children: React.ReactNode;
  height?: string;
}

export function ChartCard({ title, children, className, height = "h-72", ...props }: ChartCardProps) {
  return (
    <div className={cn("rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 shadow-[0_6px_0_#000000]", className)} {...props}>
      <h3 className="font-bold text-[#eaeaea] text-sm mb-4">{title}</h3>
      <div className={cn("relative", height)}>{children}</div>
    </div>
  );
}

export default ChartCard;
import { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

const variants: Record<string, string> = {
  default: "bg-[#FFF8E1] text-[#8E6BC2]",
  expense: "bg-[#FEE2E2] text-[#991B1B]",
  income: "bg-[#D1FAE5] text-[#065F46]",
  document: "bg-[#E3F2FD] text-[#1565C0]",
  note: "bg-[#E1BEE7] text-[#4A2270]",
};

export default function Badge({
  children,
  variant = "default",
  className,
  ...props
}: { children: React.ReactNode; variant?: keyof typeof variants; className?: string } & HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-xs font-head font-bold",
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

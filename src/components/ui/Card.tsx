import { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  header?: string;
}

export function Card({ className, header, children, ...props }: CardProps) {
  return (
    <div className={cn("rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6 transition-all hover:-translate-y-1 shadow-[0_6px_0_#000000]", className)} {...props}>
      {header && (
        <div className="mb-4">
          <h3 className="font-bold text-[#e61e1e] text-sm uppercase tracking-wide">{header}</h3>
        </div>
      )}
      <div className="p-4">{children}</div>
    </div>
  );
}

export default Card;
import { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  header?: string;
}

export default function Card({ className, header, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "bg-white rounded-2xl border-2 border-[#FFD599] shadow-[0_6px_0_#FFD599] overflow-hidden transition-transform hover:-translate-y-1 active:translate-y-2 active:shadow-[0_2px_0_#FFD599]",
        className
      )}
      {...props}
    >
      {header && (
        <div className="bg-gradient-to-r from-[#FFD93D] to-[#FFE3B3] px-4 py-3 border-b border-[#FFD599]">
          <h3 className="font-head font-black text-[#4A2270] text-sm uppercase tracking-wide">
            {header}
          </h3>
        </div>
      )}
      <div className="p-4">{children}</div>
    </div>
  );
}

import { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

export default function EmptyState({
  icon,
  title,
  description,
  className,
  ...props
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  className?: string;
} & HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("text-center py-12", className)}
      {...props}
    >
      <div className="w-16 h-16 rounded-2xl bg-[#FFF8E1] flex items-center justify-center mx-auto mb-4 shadow-[0_4px_0_#FFD599] text-[#8E6BC2]">
        {icon}
      </div>
      <h3 className="font-head font-bold text-[#5B2C8E] text-lg mb-2">{title}</h3>
      {description && (
        <p className="text-[#8E6BC2] text-sm max-w-xs mx-auto">
          {description}
        </p>
      )}
    </div>
  );
}

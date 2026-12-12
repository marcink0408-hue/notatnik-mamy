import { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

export default function AppCover({
  children,
  className,
  ...props
}: { children: React.ReactNode; className?: string } & HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "max-w-[1100px] mx-auto rounded-[28px] bg-[#5B2C8E] shadow-[0_20px_0_#3A1862,0_25px_30px_rgba(0,0,0,0.25)] border-4 border-[#7B1FA2] overflow-hidden min-h-[90vh] relative",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

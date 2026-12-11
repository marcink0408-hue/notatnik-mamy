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
        "max-w-[1100px] mx-auto rounded-[28px] bg-card border border-border shadow-lg overflow-hidden min-h-[90vh] relative",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

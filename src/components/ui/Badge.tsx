import { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

const variants: Record<string, string> = {
  default: "badge badge-default",
  expense: "badge badge-error",
  income: "badge badge-success",
  document: "badge badge-info",
  note: "badge badge-default",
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
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

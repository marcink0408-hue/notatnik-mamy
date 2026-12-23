import { ButtonHTMLAttributes, forwardRef } from "react";
import { cn } from "@/utils/cn";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", disabled, children, ...props }, ref) => {
    const base = "rounded-xl font-bold border-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all active:translate-y-[1px]";
    const variants: Record<string, string> = {
      primary: "bg-gradient-to-r from-[#e61e1e] to-[#b91515] text-white shadow-[0_6px_0_#7a0f0f] active:shadow-[0_2px_0_#7a0f0f]",
      ghost: "bg-[#1e1e1e] text-[#e61e1e] border border-[#2a2a2a] shadow-[0_4px_0_#000000] active:shadow-[0_1px_0_#000000] hover:bg-[#252525]",
      danger: "bg-gradient-to-r from-[#ef4444] to-[#b91c1c] text-white shadow-[0_6px_0_#7a0f0f] active:shadow-[0_2px_0_#7a0f0f]",
    };
    const sizes: Record<string, string> = {
      sm: "px-4 py-2 text-sm",
      md: "px-6 py-3 text-base",
      lg: "px-8 py-4 text-lg",
    };

    return (
      <button
        ref={ref}
        className={cn(base, variants[variant], sizes[size], className)}
        disabled={disabled}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
export default Button;
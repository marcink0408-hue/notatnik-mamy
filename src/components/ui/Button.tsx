import { ButtonHTMLAttributes, forwardRef } from "react";
import { cn } from "@/utils/cn";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", disabled, ...props }, ref) => {
    const base = "rounded-xl font-head font-bold border-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all active:translate-y-[2px] active:shadow-[0_2px_0_currentColor]";
    const variants: Record<string, string> = {
      primary:
        "bg-gradient-to-r from-[#5B2C8E] to-[#7B1FA2] text-white shadow-[0_6px_0_#3A1862] active:shadow-[0_2px_0_#3A1862]",
      outline:
        "bg-gradient-to-r from-[#FFD93D] to-[#FFE3B3] text-[#4A2270] shadow-[0_6px_0_#E0B35C] active:shadow-[0_2px_0_#E0B35C]",
      ghost:
        "bg-transparent text-[#8E6BC2] border border-[#FFD599] shadow-none active:bg-[#FFF8E1]/50",
      danger:
        "bg-gradient-to-r from-[#FF6B6B] to-[#EE5A6F] text-white shadow-[0_6px_0_#D63031] active:shadow-[0_2px_0_#D63031]",
    };
    const sizes: Record<string, string> = {
      sm: "px-3 py-1.5 text-sm",
      md: "px-6 py-2.5 text-base",
      lg: "px-8 py-3 text-lg",
    };

    return (
      <button
        ref={ref}
        className={cn(base, variants[variant], sizes[size], className)}
        disabled={disabled}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";
export default Button;

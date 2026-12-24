import { InputHTMLAttributes, forwardRef } from "react";
import { cn } from "@/utils/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, ...props }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label className="block text-xs font-bold text-[#8a8a8a] mb-1.5 uppercase tracking-wide">
            {label}
          </label>
        )}
        <input
          ref={ref}
          className={cn(
            "w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-medium outline-none focus:border-[#e61e1e] transition-colors",
            error && "border-[#ef4444] focus:border-[#ef4444]",
            className
          )}
          {...props}
        />
        {error && (
          <p className="mt-1 text-xs text-[#ef4444] font-bold">{error}</p>
        )}
      </div>
    );
  }
);

Input.displayName = "Input";
export default Input;
import { InputHTMLAttributes, forwardRef } from "react";
import { cn } from "@/utils/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, ...props }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label className="block text-xs font-head font-bold text-[#8E6BC2] mb-1.5 uppercase tracking-wide">
            {label}
          </label>
        )}
        <input
          ref={ref}
          className={cn(
            "w-full px-4 py-2.5 rounded-xl border-2 border-[#FFD599] bg-[#FFF8E1] text-[#5B2C8E] font-body focus:outline-none focus:border-[#5B2C8E] transition-colors",
            error && "border-[#EF4444] focus:border-[#EF4444]",
            className
          )}
          {...props}
        />
        {error && (
          <p className="mt-1 text-xs text-[#EF4444] font-head font-medium">{error}</p>
        )}
      </div>
    );
  }
);

Input.displayName = "Input";
export default Input;

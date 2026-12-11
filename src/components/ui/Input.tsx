import { InputHTMLAttributes, forwardRef } from "react";
import { cn } from "@/utils/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, ...props }, ref) => {
    return (
      <div className="w-full field">
        {label && (
          <label className="field-label">{label}</label>
        )}
        <input
          ref={ref}
          className={cn(
            "field-input",
            error && "error",
            className
          )}
          {...props}
        />
        {error && (
          <p className="field-error">{error}</p>
        )}
      </div>
    );
  }
);

Input.displayName = "Input";
export default Input;

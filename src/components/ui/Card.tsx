import { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  header?: string;
}

export default function Card({ className, header, children, ...props }: CardProps) {
  return (
    <div
      className={cn("card overflow-hidden", className)}
      {...props}
    >
      {header && (
        <div className="card-header">
          <h3 className="card-title">{header}</h3>
        </div>
      )}
      <div className="card-body">{children}</div>
    </div>
  );
}

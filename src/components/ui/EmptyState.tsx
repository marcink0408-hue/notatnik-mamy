import { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

export function EmptyState({ icon, title, description, className, ...props }: { icon: React.ReactNode; title: string; description?: string; className?: string; } & HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("text-center py-12", className)} {...props}>
      <div className="w-16 h-16 rounded-2xl bg-[#1e1e1e] flex items-center justify-center mx-auto mb-4 shadow-[0_4px_0_#000000] border border-[#2a2a2a] text-[#e61e1e]">{icon}</div>
      <h3 className="font-bold text-[#eaeaea] text-lg mb-2">{title}</h3>
      {description && <p className="text-[#8a8a8a] text-sm max-w-xs mx-auto">{description}</p>}
    </div>
  );
}

export default EmptyState;
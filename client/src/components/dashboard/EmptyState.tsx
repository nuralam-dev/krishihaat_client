import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "cn";

export function EmptyState({ icon: Icon, title, description, action, className }: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div role="status" className={cn("flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed bg-card px-6 py-10 text-center", className)}>
      <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full bg-secondary text-primary">
        <Icon className="size-5" strokeWidth={1.75} />
      </span>
      <div className="max-w-md space-y-1">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

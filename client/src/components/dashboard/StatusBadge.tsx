import { cn } from "cn";

/** Tones for every order and payment status shown in operator (and buyer) views. */
const statusTones: Record<string, string> = {
  pending: "border-amber-200/80 bg-amber-50 text-amber-800",
  confirmed: "border-primary/15 bg-secondary text-secondary-foreground",
  dispatched: "border-primary/15 bg-secondary text-secondary-foreground",
  delivered: "border-primary/20 bg-primary/10 text-primary",
  failed: "border-destructive/20 bg-destructive/10 text-destructive",
  cancelled: "border-border bg-muted text-muted-foreground",
  unpaid: "border-border bg-muted text-muted-foreground",
  paid: "border-primary/20 bg-primary/10 text-primary",
  refund_pending: "border-accent/50 bg-accent/15 text-accent-foreground",
  VALID: "border-primary/20 bg-primary/10 text-primary",
  FAILED: "border-destructive/20 bg-destructive/10 text-destructive",
  CANCELLED: "border-border bg-muted text-muted-foreground",
  // Harvest batch statuses shown in the admin registry.
  open: "border-emerald-200 bg-emerald-50 text-emerald-700",
  // Crop catalogue statuses shown in admin crop management.
  active: "border-primary/20 bg-primary/10 text-primary",
  inactive: "border-border bg-muted text-muted-foreground",
  // Operator verification status shown in admin user management.
  verified: "border-primary/20 bg-primary/10 text-primary",
};

export function StatusBadge({ value, className }: { value: string; className?: string }) {
  const tone = statusTones[value] ?? "border-border bg-muted text-muted-foreground";
  return (
    <span className={cn(
      "inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium capitalize leading-4",
      tone,
      className,
    )}>
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current opacity-70" />
      <span className="truncate">{value.replaceAll("_", " ")}</span>
    </span>
  );
}

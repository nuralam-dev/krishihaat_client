import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DashboardPagination({ page, totalPages, disabled, onChange, label }: {
  page: number;
  totalPages: number;
  disabled: boolean;
  onChange: (page: number) => void;
  label: string;
}) {
  if (totalPages <= 0) return null;
  return (
    <nav aria-label={`${label} pagination`} className="flex flex-wrap items-center justify-between gap-3">
      <Button type="button" variant="outline" className="min-h-11 gap-1.5" disabled={disabled || page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft className="size-4" aria-hidden="true" /> Previous
      </Button>
      <span aria-current="page" aria-live="polite" className="text-sm tabular-nums text-muted-foreground">
        Page {page} of {Math.max(1, totalPages)}
      </span>
      <Button type="button" variant="outline" className="min-h-11 gap-1.5" disabled={disabled || page >= totalPages} onClick={() => onChange(page + 1)}>
        Next <ChevronRight className="size-4" aria-hidden="true" />
      </Button>
    </nav>
  );
}

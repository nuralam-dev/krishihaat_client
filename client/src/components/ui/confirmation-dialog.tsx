"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

export function ConfirmationDialog({ title, description, pending, error, onConfirm, onClose, confirmLabel, pendingLabel, destructive = false }: {
  title: string; description: ReactNode; pending: boolean; error: string;
  onConfirm: () => void; onClose: () => void;
  confirmLabel: string; pendingLabel: string; destructive?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return <dialog ref={dialog} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} aria-busy={pending}
    onCancel={(event) => { event.preventDefault(); if (!pending) onClose(); }}
    className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border bg-card p-6 text-card-foreground shadow-xl backdrop:bg-black/50">
    <h2 id={`${id}-title`} className="text-xl font-semibold">{title}</h2>
    <p id={`${id}-description`} className="mt-3 break-words text-muted-foreground">{description}</p>
    {error && <p role="alert" className="mt-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    <div className="mt-6 flex flex-wrap justify-end gap-3">
      <Button type="button" variant="outline" className="min-h-11" autoFocus disabled={pending} onClick={onClose}>Cancel</Button>
      <Button type="button" variant={destructive ? "destructive" : "default"} className="min-h-11" disabled={pending} onClick={onConfirm}>{pending ? pendingLabel : confirmLabel}</Button>
    </div>
  </dialog>;
}

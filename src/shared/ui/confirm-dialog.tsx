"use client";

import { AlertDialog } from "radix-ui";
import { useState, useTransition, type ReactNode } from "react";

import { Button } from "./button";

/**
 * Confirmação antes de uma ação que não pode ser desfeita (ex.: excluir uma movimentação).
 * Usa o AlertDialog do Radix: foco preso no diálogo, Esc cancela, o foco inicial vai para
 * "Cancelar" (a opção segura) e volta ao gatilho ao fechar.
 *
 * `onConfirm` pode devolver uma mensagem de erro; nesse caso o diálogo continua aberto e a mostra.
 */
export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  pendingLabel = "Aguarde…",
  onConfirm,
}: {
  trigger: ReactNode;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  pendingLabel?: string;
  onConfirm: () => Promise<string | void>;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (!next) setError(null);
      }}
    >
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-[2px] data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <AlertDialog.Content className="fixed inset-x-4 bottom-4 z-50 mx-auto grid max-w-md gap-4 rounded-xl bg-card p-5 shadow-lg ring-1 ring-foreground/10 duration-150 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2 data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-bottom-4 data-closed:animate-out data-closed:fade-out-0">
          <div className="grid gap-1.5">
            <AlertDialog.Title className="text-base font-semibold">{title}</AlertDialog.Title>
            <AlertDialog.Description className="text-sm text-muted-foreground">
              {description}
            </AlertDialog.Description>
          </div>
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
            <AlertDialog.Cancel asChild>
              <Button variant="outline" className="h-10 px-4" disabled={pending}>
                Cancelar
              </Button>
            </AlertDialog.Cancel>
            <Button
              variant="destructive"
              className="h-10 px-4"
              disabled={pending}
              onClick={() => {
                setError(null);
                startTransition(async () => {
                  const failure = await onConfirm();
                  if (failure) setError(failure);
                  else setOpen(false);
                });
              }}
            >
              {pending ? pendingLabel : confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

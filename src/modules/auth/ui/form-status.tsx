import { CircleCheck, CircleX } from "lucide-react";

/** Mensagem do formulário inteiro: erro (role=alert) ou sucesso (role=status). */
export function FormStatus({ kind, children }: { kind: "error" | "success"; children: string }) {
  if (kind === "error") {
    return (
      <p
        role="alert"
        className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
      >
        <CircleX className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>{children}</span>
      </p>
    );
  }
  return (
    <p
      role="status"
      className="flex items-start gap-2 rounded-lg bg-positive-soft px-3 py-2.5 text-sm"
    >
      <CircleCheck className="mt-0.5 size-4 shrink-0 text-positive" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

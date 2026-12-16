import { CircleAlert, OctagonAlert } from "lucide-react";
import { cn } from "cn";

import { type Cents, formatMoney, percentOf } from "@/shared/lib/money";

import { Money } from "./money";

/** Limiar a partir do qual o uso do limite de gastos de uma categoria merece atenção. */
export const USAGE_WARNING_PERCENT = 80;

export type UsageStatus = "ok" | "warning" | "over";

export function usageStatus(percent: number): UsageStatus {
  if (percent >= 100) return "over";
  if (percent >= USAGE_WARNING_PERCENT) return "warning";
  return "ok";
}

// Cor e ícone só para o que exige atenção; dentro do limite, a barra fica em tinta atenuada.
const STATUS = {
  ok: {
    label: "Dentro do limite",
    Icon: null,
    bar: "bg-foreground/55",
    text: "text-muted-foreground",
  },
  warning: { label: "Perto do limite", Icon: CircleAlert, bar: "bg-warning", text: "text-warning" },
  over: {
    label: "Limite ultrapassado",
    Icon: OctagonAlert,
    bar: "bg-negative",
    text: "text-negative",
  },
} as const;

/**
 * Medidor de uso de um limite: fio de 2 px. O estado aparece por cor, ícone e texto — nunca só
 * por cor.
 */
export function UsageMeter({
  label,
  used,
  limit,
  className,
}: {
  label: string;
  used: Cents;
  limit: Cents;
  className?: string;
}) {
  const percent = percentOf(used, limit);
  const status = usageStatus(percent);
  const { label: statusLabel, Icon, bar, text } = STATUS[status];
  const width = Math.max(0, Math.min(percent, 100));

  return (
    <div className={cn("grid gap-2", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
          <Money value={used} size="sm" className="text-foreground" /> de{" "}
          <Money value={limit} size="sm" />
        </span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={width}
        aria-valuetext={`${percent}% usado: ${formatMoney(used)} de ${formatMoney(limit)}. ${statusLabel}.`}
        className="h-0.5 bg-border"
      >
        <div className={cn("h-full", bar)} style={{ width: `${width}%` }} />
      </div>
      <div className={cn("flex items-center gap-1.5 text-xs tabular-nums", text)}>
        {Icon && <Icon className="size-3.5" strokeWidth={1.75} aria-hidden />}
        <span>
          {statusLabel}: {percent}% usado
        </span>
      </div>
    </div>
  );
}

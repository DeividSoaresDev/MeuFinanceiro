"use client";

import { useId, useState } from "react";
import { cn } from "cn";

import { type Cents, parseMoney } from "@/shared/lib/money";

/**
 * Campo de valor em reais. Aceita o jeito brasileiro de digitar ("1.234,56", "89,9", "150") e
 * valida com `parseMoney` — o mesmo leitor usado no servidor. Devolve centavos ou `null`.
 *
 * Teclado numérico com vírgula no celular (`inputMode="decimal"`).
 */
export function MoneyInput({
  id,
  name,
  defaultValue = "",
  allowNegative = false,
  invalid,
  onValueChange,
  className,
  "aria-describedby": describedBy,
  ...rest
}: {
  id?: string;
  name?: string;
  defaultValue?: string;
  allowNegative?: boolean;
  invalid?: boolean;
  onValueChange?: (value: Cents | null, text: string) => void;
  className?: string;
  "aria-describedby"?: string;
  disabled?: boolean;
  required?: boolean;
}) {
  const fallbackId = useId();
  const [text, setText] = useState(defaultValue);

  return (
    <div
      className={cn(
        "flex h-10 items-center rounded-md border border-input bg-card pl-3 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/25 has-disabled:opacity-60",
        invalid &&
          "border-destructive focus-within:border-destructive focus-within:ring-destructive/20",
        className,
      )}
    >
      <span aria-hidden className="mr-2 text-sm text-muted-foreground">
        R$
      </span>
      <input
        id={id ?? fallbackId}
        name={name}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0,00"
        value={text}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(event) => {
          const next = event.target.value;
          setText(next);
          const parsed = parseMoney(next);
          const accepted = parsed !== null && (allowNegative || parsed >= 0) ? parsed : null;
          onValueChange?.(accepted, next);
        }}
        className="h-full min-w-0 flex-1 bg-transparent pr-3 text-base tabular-nums outline-none placeholder:text-muted-foreground/70 disabled:cursor-not-allowed sm:text-sm"
        {...rest}
      />
    </div>
  );
}

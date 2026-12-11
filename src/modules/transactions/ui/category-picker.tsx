"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "cn";

import type { Category } from "@/modules/categories";

/**
 * Grade de categorias (radiogroup): toque único no celular, setas no teclado.
 * Os ícones chegam prontos (`icons`, renderizados no servidor), porque a API pública do módulo
 * categories também traz código de servidor e não pode ser importada por componentes de cliente.
 */
export function CategoryPicker({
  id,
  categories,
  icons,
  value,
  onChange,
  invalid,
  describedBy,
}: {
  id: string;
  categories: readonly Category[];
  icons: Readonly<Record<string, ReactNode>>;
  value: string;
  onChange: (id: string) => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const selectedIndex = categories.findIndex((c) => c.id === value);
  const focusIndex = selectedIndex === -1 ? 0 : selectedIndex;

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const delta = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!delta) return;
    event.preventDefault();
    const next = (index + delta + categories.length) % categories.length;
    const category = categories[next];
    if (!category) return;
    onChange(category.id);
    refs.current[next]?.focus();
  };

  return (
    <div
      id={id}
      role="radiogroup"
      aria-label="Categoria"
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className="grid grid-cols-3 gap-2 sm:grid-cols-4"
    >
      {categories.map((category, index) => {
        const selected = category.id === value;
        return (
          <button
            key={category.id}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={index === focusIndex ? 0 : -1}
            onClick={() => onChange(category.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              "flex min-h-[4.5rem] flex-col items-center justify-center gap-1.5 rounded-xl border bg-card px-1.5 py-2 text-center text-xs leading-tight transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected
                ? "border-primary bg-accent font-medium text-accent-foreground ring-1 ring-primary"
                : "hover:bg-muted",
              invalid && !selected && "border-destructive/60",
            )}
          >
            <span
              className={cn(
                "[&>span]:size-8",
                selected && "[&>span]:bg-card [&>span]:text-primary",
              )}
            >
              {icons[category.id]}
            </span>
            <span className="line-clamp-2 break-words">
              {category.name}
              {category.archived && <span className="sr-only"> (arquivada)</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

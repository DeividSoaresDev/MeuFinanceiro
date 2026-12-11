"use client";

import { useRef, type KeyboardEvent } from "react";
import { cn } from "cn";

import { CATEGORY_ICON_KEYS, type CategoryIconKey } from "../domain/category-icons";

import { CategoryIcon } from "./category-icon";

const ICON_LABELS: Record<CategoryIconKey, string> = {
  food: "Refeição",
  groceries: "Mercado",
  transport: "Carro",
  fuel: "Combustível",
  housing: "Casa",
  utilities: "Energia",
  health: "Saúde",
  fitness: "Academia",
  leisure: "Lazer",
  travel: "Viagem",
  shopping: "Compras",
  clothing: "Roupas",
  subscriptions: "Assinatura",
  phone: "Celular",
  education: "Educação",
  kids: "Crianças",
  pets: "Animais",
  gifts: "Presentes",
  coffee: "Café",
  salary: "Salário",
  "extra-income": "Renda extra",
  services: "Serviços",
  other: "Outros",
};

/** Grade de ícones (radiogroup com setas). */
export function IconPicker({
  id,
  value,
  onChange,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (icon: CategoryIconKey) => void;
  invalid?: boolean;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const selectedIndex = Math.max(0, CATEGORY_ICON_KEYS.indexOf(value as CategoryIconKey));

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const delta = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!delta) return;
    event.preventDefault();
    const next = (index + delta + CATEGORY_ICON_KEYS.length) % CATEGORY_ICON_KEYS.length;
    const key = CATEGORY_ICON_KEYS[next];
    if (!key) return;
    onChange(key);
    refs.current[next]?.focus();
  };

  return (
    <div
      id={id}
      role="radiogroup"
      aria-label="Ícone"
      aria-invalid={invalid || undefined}
      className="grid grid-cols-6 gap-1.5 sm:grid-cols-8"
    >
      {CATEGORY_ICON_KEYS.map((key, index) => {
        const selected = index === selectedIndex && value === key;
        return (
          <button
            key={key}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={ICON_LABELS[key]}
            title={ICON_LABELS[key]}
            tabIndex={index === selectedIndex ? 0 : -1}
            onClick={() => onChange(key)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              "flex items-center justify-center rounded-lg p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected && "ring-2 ring-primary",
            )}
          >
            <CategoryIcon
              icon={key}
              className={cn(selected && "bg-accent text-accent-foreground")}
            />
          </button>
        );
      })}
    </div>
  );
}

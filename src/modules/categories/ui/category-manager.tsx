"use client";

import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";

import type { ActionResult } from "@/shared/lib/action-result";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/confirm-dialog";
import { FormStatus } from "@/shared/ui/form-status";
import { SegmentedControl } from "@/shared/ui/segmented-control";

import {
  archiveCategoryAction,
  deleteCategoryAction,
  moveCategoryAction,
  restoreCategoryAction,
} from "../application/actions";
import type { CategoriesByKind } from "../application/queries";
import type { Category } from "../domain/category";
import type { CategoryKind } from "../domain/default-categories";

import { CategoryIcon } from "./category-icon";
import { EditCategoryForm, NewCategoryForm } from "./category-form";

const KIND_OPTIONS = [
  { value: "expense", label: "Despesas" },
  { value: "income", label: "Receitas" },
] as const;

/** Gerenciamento de categorias: criar, editar, reordenar, arquivar, restaurar e excluir. */
export function CategoryManager({
  categories,
  initialKind = "expense",
}: {
  categories: CategoriesByKind;
  initialKind?: CategoryKind;
}) {
  const [kind, setKind] = useState<CategoryKind>(initialKind);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  const { active, archived } = categories[kind];

  const run = (action: () => Promise<ActionResult>) => {
    setFeedback(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok || result.message) setFeedback(result);
    });
  };

  return (
    <div className="grid gap-6">
      <SegmentedControl
        label="Tipo de categoria"
        value={kind}
        options={KIND_OPTIONS}
        onChange={(next) => {
          setKind(next);
          setEditingId(null);
          setCreating(false);
          setFeedback(null);
        }}
      />

      <div aria-live="polite" className="empty:hidden">
        {feedback && !feedback.ok && feedback.formError && (
          <FormStatus kind="error">{feedback.formError}</FormStatus>
        )}
        {feedback?.ok && feedback.message && (
          <FormStatus kind="success">{feedback.message}</FormStatus>
        )}
      </div>

      <section aria-labelledby="categorias-ativas" className="grid gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="categorias-ativas" className="text-sm font-medium text-muted-foreground">
            {kind === "expense" ? "Categorias de despesa" : "Categorias de receita"} (
            {active.length})
          </h2>
          {!creating && (
            <Button
              variant="outline"
              className="h-10"
              onClick={() => {
                setCreating(true);
                setEditingId(null);
              }}
            >
              <Plus aria-hidden />
              Nova categoria
            </Button>
          )}
        </div>

        {creating && (
          <div className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
            <NewCategoryForm key={kind} kind={kind} onDone={() => setCreating(false)} />
            <Button variant="ghost" className="mt-2 h-10 w-full" onClick={() => setCreating(false)}>
              Fechar
            </Button>
          </div>
        )}

        {active.length === 0 ? (
          <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            Nenhuma categoria ativa deste tipo. Crie uma para poder registrar lançamentos.
          </p>
        ) : (
          <ul className="divide-y rounded-xl bg-card ring-1 ring-foreground/10">
            {active.map((category, index) => (
              <li key={category.id} className="p-3">
                {editingId === category.id ? (
                  <EditCategoryForm category={category} onDone={() => setEditingId(null)} />
                ) : (
                  <ActiveRow
                    category={category}
                    isFirst={index === 0}
                    isLast={index === active.length - 1}
                    disabled={pending}
                    onEdit={() => {
                      setEditingId(category.id);
                      setCreating(false);
                    }}
                    onMove={(direction) =>
                      run(() => moveCategoryAction({ id: category.id, direction }))
                    }
                    onArchive={() => run(() => archiveCategoryAction(category.id))}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {archived.length > 0 && (
        <details className="group rounded-xl bg-card ring-1 ring-foreground/10">
          <summary className="cursor-pointer list-none rounded-xl px-4 py-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Arquivadas ({archived.length})
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              não aparecem no lançamento, mas continuam nas movimentações
            </span>
          </summary>
          <ul className="divide-y border-t">
            {archived.map((category) => (
              <li key={category.id} className="flex items-center gap-3 p-3">
                <CategoryIcon icon={category.icon} className="opacity-60" />
                <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                  {category.name}
                </span>
                <Button
                  variant="ghost"
                  className="h-10"
                  disabled={pending}
                  onClick={() => run(() => restoreCategoryAction(category.id))}
                >
                  <ArchiveRestore aria-hidden />
                  Restaurar
                </Button>
                <ConfirmDialog
                  trigger={
                    <Button
                      variant="ghost"
                      size="icon-lg"
                      aria-label={`Excluir ${category.name}`}
                      disabled={pending}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  }
                  title={`Excluir a categoria "${category.name}"?`}
                  description="A exclusão é definitiva. Só é possível excluir uma categoria que nunca foi usada em movimentações ou limites; se estiver em uso, ela continua arquivada."
                  confirmLabel="Excluir"
                  pendingLabel="Excluindo…"
                  onConfirm={async () => {
                    const result = await deleteCategoryAction(category.id);
                    if (!result.ok) return result.formError ?? "Não foi possível excluir.";
                    setFeedback(result);
                  }}
                />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function ActiveRow({
  category,
  isFirst,
  isLast,
  disabled,
  onEdit,
  onMove,
  onArchive,
}: {
  category: Category;
  isFirst: boolean;
  isLast: boolean;
  disabled: boolean;
  onEdit: () => void;
  onMove: (direction: "up" | "down") => void;
  onArchive: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <CategoryIcon icon={category.icon} />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{category.name}</span>
      <div className="flex items-center">
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label={`Mover ${category.name} para cima`}
          disabled={disabled || isFirst}
          onClick={() => onMove("up")}
        >
          <ArrowUp aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label={`Mover ${category.name} para baixo`}
          disabled={disabled || isLast}
          onClick={() => onMove("down")}
        >
          <ArrowDown aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label={`Editar ${category.name}`}
          disabled={disabled}
          onClick={onEdit}
        >
          <Pencil aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label={`Arquivar ${category.name}`}
          title="Arquivar"
          disabled={disabled}
          onClick={onArchive}
        >
          <Archive aria-hidden />
        </Button>
      </div>
    </div>
  );
}

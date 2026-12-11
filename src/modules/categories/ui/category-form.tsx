"use client";

import { useId } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

import { Button } from "@/shared/ui/button";
import { FormField, describedBy } from "@/shared/ui/form-field";
import { FormStatus } from "@/shared/ui/form-status";
import { Input } from "@/shared/ui/input";
import { useActionForm } from "@/shared/ui/use-action-form";

import { createCategoryAction, updateCategoryAction } from "../application/actions";
import type { Category } from "../domain/category";
import { isCategoryIconKey, type CategoryIconKey } from "../domain/category-icons";
import type { CategoryKind } from "../domain/default-categories";
import { CATEGORY_NAME_MAX_LENGTH, createCategorySchema, updateCategorySchema } from "../schemas";

import { IconPicker } from "./icon-picker";

function Fields({
  nameProps,
  nameError,
  icon,
  iconError,
  setIcon,
}: {
  nameProps: UseFormRegisterReturn;
  nameError?: string;
  icon: string;
  iconError?: string;
  setIcon: (icon: CategoryIconKey) => void;
}) {
  const ids = { name: useId(), icon: useId() };
  return (
    <>
      <FormField id={ids.name} label="Nome" error={nameError}>
        <Input
          id={ids.name}
          autoComplete="off"
          maxLength={CATEGORY_NAME_MAX_LENGTH + 10}
          className="h-11 sm:h-10"
          aria-invalid={nameError ? true : undefined}
          aria-describedby={describedBy(ids.name, { error: nameError })}
          {...nameProps}
        />
      </FormField>
      <FormField id={ids.icon} label="Ícone" error={iconError}>
        <IconPicker id={ids.icon} value={icon} onChange={setIcon} invalid={Boolean(iconError)} />
      </FormField>
    </>
  );
}

export function NewCategoryForm({ kind, onDone }: { kind: CategoryKind; onDone?: () => void }) {
  const empty = { kind, name: "", icon: "other" as const };
  const { form, onSubmit, pending, result } = useActionForm({
    schema: createCategorySchema,
    defaultValues: empty,
    action: createCategoryAction,
    onSuccess: (f) => {
      f.reset(empty);
      onDone?.();
    },
  });
  const { errors } = form.formState;

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="grid gap-4"
      aria-label={kind === "expense" ? "Nova categoria de despesa" : "Nova categoria de receita"}
    >
      <Fields
        nameProps={form.register("name")}
        nameError={errors.name?.message}
        icon={form.watch("icon")}
        iconError={errors.icon?.message}
        setIcon={(value) => form.setValue("icon", value, { shouldValidate: true })}
      />
      {result && !result.ok && result.formError && !errors.name && (
        <FormStatus kind="error">{result.formError}</FormStatus>
      )}
      {result?.ok && result.message && <FormStatus kind="success">{result.message}</FormStatus>}
      <Button type="submit" className="h-11 sm:h-10" disabled={pending}>
        {pending ? "Criando…" : "Criar categoria"}
      </Button>
    </form>
  );
}

export function EditCategoryForm({ category, onDone }: { category: Category; onDone: () => void }) {
  const { form, onSubmit, pending, result } = useActionForm({
    schema: updateCategorySchema,
    defaultValues: {
      id: category.id,
      name: category.name,
      icon: isCategoryIconKey(category.icon) ? category.icon : "other",
    },
    action: updateCategoryAction,
    onSuccess: onDone,
  });
  const { errors } = form.formState;

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="grid gap-4"
      aria-label={`Editar categoria ${category.name}`}
    >
      <Fields
        nameProps={form.register("name")}
        nameError={errors.name?.message}
        icon={form.watch("icon")}
        iconError={errors.icon?.message}
        setIcon={(value) => form.setValue("icon", value, { shouldValidate: true })}
      />
      {result && !result.ok && result.formError && !errors.name && (
        <FormStatus kind="error">{result.formError}</FormStatus>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="h-11 sm:h-10" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" className="h-11 sm:h-10" disabled={pending}>
          {pending ? "Salvando…" : "Salvar"}
        </Button>
      </div>
    </form>
  );
}

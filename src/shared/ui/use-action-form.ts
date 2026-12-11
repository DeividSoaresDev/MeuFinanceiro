"use client";

// Liga um formulário do React Hook Form (validado com o schema Zod no navegador) a uma Server
// Action que valida de novo no servidor. Erros por campo vindos do servidor voltam para os campos.
import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import {
  useForm,
  type DefaultValues,
  type FieldValues,
  type Path,
  type UseFormReturn,
} from "react-hook-form";
import type { z } from "zod";

import type { ActionResult } from "@/shared/lib/action-result";

export function useActionForm<Schema extends z.ZodType<FieldValues, FieldValues>>(options: {
  schema: Schema;
  defaultValues: DefaultValues<z.input<Schema>>;
  /**
   * Recebe os valores já validados e também os brutos (como digitados). Envie os brutos quando
   * o servidor precisar fazer a mesma conversão (ex.: texto do valor em reais → centavos).
   */
  action: (values: z.output<Schema>, raw: z.input<Schema>) => Promise<ActionResult | void>;
  /** Chamado depois de um resultado `ok` (ex.: limpar o formulário para o próximo lançamento). */
  onSuccess?: (form: UseFormReturn<z.input<Schema>, unknown, z.output<Schema>>) => void;
}) {
  const form = useForm<z.input<Schema>, unknown, z.output<Schema>>({
    resolver: zodResolver(options.schema),
    defaultValues: options.defaultValues,
    mode: "onTouched",
  });
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  const onSubmit = form.handleSubmit((values) => {
    setResult(null);
    startTransition(async () => {
      // Em caso de sucesso com redirect(), a navegação acontece e não há retorno.
      const outcome = await options.action(values, form.getValues());
      if (!outcome) return;
      setResult(outcome);
      if (outcome.ok) {
        options.onSuccess?.(form);
        return;
      }
      if (outcome.fieldErrors) {
        for (const [field, message] of Object.entries(outcome.fieldErrors)) {
          form.setError(field as Path<z.input<Schema>>, { message });
        }
      }
    });
  });

  return { form, onSubmit, pending, result, clearResult: () => setResult(null) };
}

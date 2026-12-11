// Validação das entradas de categorias (mesmo schema no navegador e no servidor).
import { z } from "zod";

import { CATEGORY_ICON_KEYS } from "./domain/category-icons";

export const CATEGORY_NAME_MAX_LENGTH = 40;

const CONTROL_CHARS = /\p{Cc}/u;

/** Nome: espaços nas pontas removidos e repetidos reduzidos a um; 1 a 40 caracteres. */
export const categoryNameSchema = z
  .string({ error: "Informe o nome." })
  .transform((value) => value.trim().replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .min(1, { error: "Informe o nome." })
      .max(CATEGORY_NAME_MAX_LENGTH, {
        error: `Use no máximo ${CATEGORY_NAME_MAX_LENGTH} caracteres.`,
      })
      .refine((value) => !CONTROL_CHARS.test(value), { error: "Use apenas texto comum." }),
  );

export const categoryKindSchema = z.enum(["income", "expense"], {
  error: "Escolha receita ou despesa.",
});

export const categoryIconSchema = z.enum(CATEGORY_ICON_KEYS, { error: "Escolha um ícone." });

export const categoryIdSchema = z.uuid({ error: "Categoria inválida." });

export const createCategorySchema = z.object({
  kind: categoryKindSchema,
  name: categoryNameSchema,
  icon: categoryIconSchema,
});

export const updateCategorySchema = z.object({
  id: categoryIdSchema,
  name: categoryNameSchema,
  icon: categoryIconSchema,
});

export const moveCategorySchema = z.object({
  id: categoryIdSchema,
  direction: z.enum(["up", "down"]),
});

export type CreateCategoryInput = z.input<typeof createCategorySchema>;
export type UpdateCategoryInput = z.input<typeof updateCategorySchema>;

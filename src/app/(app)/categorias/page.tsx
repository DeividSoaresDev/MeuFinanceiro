import type { Metadata } from "next";
import { Suspense } from "react";

import { CategoryManager, getCategoriesByKind } from "@/modules/categories";
import { Skeleton } from "@/shared/ui/skeleton";

export const metadata: Metadata = { title: "Categorias · MeuFinanceiro" };

export default function CategoriesPage({ searchParams }: PageProps<"/categorias">) {
  return (
    <div className="mx-auto grid max-w-2xl gap-6">
      <div className="grid gap-1">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Categorias</h1>
        <p className="text-sm text-muted-foreground">
          Organize suas receitas e despesas. A ordem daqui é a ordem do lançamento.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <CategoriesContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CategoriesContent({ searchParams }: Pick<PageProps<"/categorias">, "searchParams">) {
  const [categories, params] = await Promise.all([getCategoriesByKind(), searchParams]);
  return (
    <CategoryManager
      categories={categories}
      initialKind={params.tipo === "receita" ? "income" : "expense"}
    />
  );
}

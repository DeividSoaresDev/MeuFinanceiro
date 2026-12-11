// Componente de servidor do lançamento: monta os ícones das categorias (CategoryIcon vem da API
// pública de categories, que inclui código de servidor) e entrega tudo pronto ao formulário de
// cliente.
import { CategoryIcon, type Category } from "@/modules/categories";
import type { IsoDate } from "@/shared/lib/dates";

import { TransactionFormClient, type TransactionFormInitial } from "./transaction-form";

export function TransactionForm(props: {
  mode: "create" | "edit";
  categories: readonly Category[];
  initial: TransactionFormInitial;
  today: IsoDate;
  listHref?: string;
}) {
  const categoryIcons = Object.fromEntries(
    props.categories.map((c) => [c.id, <CategoryIcon key={c.id} icon={c.icon} />]),
  );
  return <TransactionFormClient {...props} categoryIcons={categoryIcons} />;
}

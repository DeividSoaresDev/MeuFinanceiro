// Componente de servidor do lançamento: monta os ícones das categorias (CategoryIcon vem da API
// pública de categories, que inclui código de servidor) e entrega tudo pronto ao formulário de
// cliente. Na criação, o formulário aceita o rascunho do lançamento por voz.
import { CategoryIcon, type Category } from "@/modules/categories";
import type { IsoDate } from "@/shared/lib/dates";

import { NewTransactionForm } from "./new-transaction-form";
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
  if (props.mode === "create") {
    const { mode: _mode, ...rest } = props;
    return <NewTransactionForm {...rest} categoryIcons={categoryIcons} />;
  }
  return <TransactionFormClient {...props} categoryIcons={categoryIcons} />;
}

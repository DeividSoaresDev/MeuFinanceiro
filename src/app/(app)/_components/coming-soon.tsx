import type { LucideIcon } from "lucide-react";
import { Suspense } from "react";

import { requireUser } from "@/modules/auth";
import { EmptyState } from "@/shared/ui/empty-state";
import { Skeleton } from "@/shared/ui/skeleton";

/**
 * Página provisória da casca de navegação (Etapa 1). Diz com honestidade que a tela ainda não
 * existe e em que etapa chega; nenhum dado financeiro, real ou fictício, é exibido.
 */
export function ComingSoonPage({
  title,
  icon,
  description,
  stage,
}: {
  title: string;
  icon: LucideIcon;
  description: string;
  stage: string;
}) {
  return (
    <div className="mx-auto grid max-w-2xl gap-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight">{title}</h1>
      <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}>
        <ComingSoonContent icon={icon} description={description} stage={stage} />
      </Suspense>
    </div>
  );
}

async function ComingSoonContent({
  icon,
  description,
  stage,
}: {
  icon: LucideIcon;
  description: string;
  stage: string;
}) {
  await requireUser();
  return <EmptyState icon={icon} title={`Em construção — ${stage}`} description={description} />;
}

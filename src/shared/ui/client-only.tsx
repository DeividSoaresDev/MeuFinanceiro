"use client";

import { type ReactNode, useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * Renderiza `children` só no navegador; no servidor (e na hidratação) mostra `fallback`.
 *
 * Para componentes que não têm o que mostrar no servidor e geram valores instáveis na
 * renderização — ex.: gráficos do Recharts, que medem o contêiner e criam IDs internos com
 * `Math.random()`. Renderizá-los no servidor travaria o pré-render do Next.js e geraria
 * diferenças de hidratação. O `fallback` deve reservar o mesmo espaço, para não deslocar a página.
 */
export function ClientOnly({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const isClient = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return isClient ? children : fallback;
}

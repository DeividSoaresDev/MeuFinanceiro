// Gravura de uma cédula fictícia (sem moeda, país, retrato ou números), em imagem estática leve
// (~28 KB). Sem vídeo e sem movimento: nada a respeitar ou a baixar além da imagem.
const IMAGE_SRC = "/media/cedula-gravura.jpg";

/**
 * Fundo do palco de boas-vindas (entrar e criar conta). Decorativo (aria-hidden).
 * Fica dentro de um contêiner escuro (classe "dark"): o véu usa o fundo do tema escuro, e o
 * texto por cima mantém contraste ≥ 7:1 mesmo sobre o trecho mais claro da gravura.
 */
export function BanknoteBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div
        className="absolute inset-0 bg-cover bg-center opacity-35 mix-blend-luminosity"
        style={{ backgroundImage: `url(${IMAGE_SRC})` }}
      />
      <div className="absolute inset-0 bg-[linear-gradient(to_top,var(--background)_15%,color-mix(in_oklab,var(--background)_70%,transparent)_100%)]" />
    </div>
  );
}

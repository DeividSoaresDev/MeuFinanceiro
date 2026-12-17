// Último quadro do vídeo de abertura (a cédula reconstruída), em imagem estática leve (~62 KB).
// A abertura encolhe até este palco e termina exatamente nesta imagem.
const IMAGE_SRC = "/intro/cedula-final.jpg";

/**
 * Fundo do palco de boas-vindas (entrar e criar conta). Decorativo (aria-hidden).
 * Fica dentro de um contêiner escuro (classe "dark"): o véu usa o fundo do tema escuro, e o
 * texto por cima mantém contraste alto mesmo sobre o trecho mais claro da imagem.
 */
export function BanknoteBackdrop() {
  return (
    // data-intro-target: até onde a abertura em vídeo encolhe (intro-video.tsx).
    <div
      aria-hidden
      data-intro-target=""
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      <div
        className="absolute inset-0 bg-cover bg-center opacity-35"
        style={{ backgroundImage: `url(${IMAGE_SRC})` }}
      />
      <div className="absolute inset-0 bg-[linear-gradient(to_top,var(--background)_15%,color-mix(in_oklab,var(--background)_70%,transparent)_100%)]" />
    </div>
  );
}

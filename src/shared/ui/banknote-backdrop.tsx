"use client";

import { useEffect, useRef } from "react";

// WebM (VP9) primeiro, menor e aceito por todos os navegadores atuais; MP4 (H.264) de reserva.
const VIDEO_WEBM = "/media/cedula-gravura.webm";
const VIDEO_MP4 = "/media/cedula-gravura.mp4";
const POSTER_SRC = "/media/cedula-gravura.jpg";

/**
 * Fundo das telas de acesso: gravura de uma cédula fictícia (sem moeda, país, retrato ou
 * números), em loop lento e sem som. Decorativo (aria-hidden).
 *
 * - Com "reduzir movimento", fica só a imagem estática (o vídeo nem é baixado: preload="none"
 *   e o play só acontece aqui, depois de consultar a preferência).
 * - "veil" (telas de senha): fixo na tela, com um véu na cor do papel que mantém o contraste da
 *   marca e do seletor de tema por cima.
 * - "stage" (entrar e criar conta): preenche o palco escuro de boas-vindas, em destaque.
 */
export function BanknoteBackdrop({ variant = "veil" }: { variant?: "veil" | "stage" }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    const sync = () => {
      if (reduced.matches) {
        video.pause();
        return;
      }
      // Autoplay pode ser recusado (economia de dados, aba em segundo plano): fica a imagem.
      video.play().catch(() => undefined);
    };

    sync();
    reduced.addEventListener("change", sync);
    return () => reduced.removeEventListener("change", sync);
  }, []);

  const video = (
    <video
      ref={videoRef}
      className={
        variant === "stage"
          ? // Palco: a gravura em luminosidade sobre o anil, com um deslocamento lento de câmera.
            "size-full animate-drift object-cover opacity-55 mix-blend-luminosity"
          : "size-full scale-105 object-cover opacity-90 dark:opacity-30"
      }
      poster={POSTER_SRC}
      muted
      loop
      playsInline
      preload="none"
      disablePictureInPicture
      tabIndex={-1}
    >
      <source src={VIDEO_WEBM} type="video/webm" />
      <source src={VIDEO_MP4} type="video/mp4" />
    </video>
  );

  if (variant === "stage") {
    // Dentro de um contêiner escuro (classe "dark"): o véu usa o fundo do tema escuro, e o texto
    // por cima mantém contraste ≥ 7:1 mesmo no quadro mais claro do vídeo.
    return (
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_85%_10%,color-mix(in_oklab,var(--primary)_38%,var(--background))_0%,var(--background)_70%)]" />
        {video}
        <div className="absolute inset-0 bg-[linear-gradient(to_top,var(--background)_8%,color-mix(in_oklab,var(--background)_82%,transparent)_45%,color-mix(in_oklab,var(--background)_35%,transparent)_100%)] lg:bg-[linear-gradient(to_top_right,var(--background)_10%,color-mix(in_oklab,var(--background)_80%,transparent)_50%,color-mix(in_oklab,var(--background)_30%,transparent)_100%)]" />
      </div>
    );
  }

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {video}
      {/* Véu: centro mais claro (onde fica o cartão), bordas deixam a gravura aparecer. */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,var(--background)_0%,color-mix(in_oklab,var(--background)_78%,transparent)_45%,color-mix(in_oklab,var(--background)_45%,transparent)_100%)]" />
    </div>
  );
}

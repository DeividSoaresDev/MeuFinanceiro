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
 * - Um véu na cor do papel mantém o contraste da marca e do seletor de tema por cima.
 */
export function BanknoteBackdrop() {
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

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <video
        ref={videoRef}
        className="size-full scale-105 object-cover opacity-90 dark:opacity-30"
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
      {/* Véu: centro mais claro (onde fica o cartão), bordas deixam a gravura aparecer. */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,var(--background)_0%,color-mix(in_oklab,var(--background)_78%,transparent)_45%,color-mix(in_oklab,var(--background)_45%,transparent)_100%)]" />
    </div>
  );
}

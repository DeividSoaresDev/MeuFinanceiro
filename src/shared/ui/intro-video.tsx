"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Abertura em vídeo do MeuFinanceiro.
 *
 * O vídeo cobre a tela inteira. Ao terminar (ou em "Pular introdução" / Esc), ele encolhe até o
 * palco de entrar/criar conta (o elemento com `data-intro-target`) e escurece até virar o fundo
 * dele, que usa o último quadro do vídeo. O formulário já está por baixo.
 *
 * Quem decide se a abertura aparece é o IntroBootScript, no <head>, antes da primeira pintura
 * (como o ThemeScript): sem ele a tela de login piscaria antes do vídeo. Não aparece de novo na
 * mesma aba, nem com "reduzir movimento" ou "economia de dados".
 */

export const INTRO_STORAGE_KEY = "mf-intro-vista";
// Atributo do palco de entrar/criar conta (BanknoteBackdrop), escrito lá por extenso.
const INTRO_TARGET_ATTRIBUTE = "data-intro-target";

const VIDEO_SRC = "/intro/intro.mp4";
const VIDEO_SRC_SMALL = "/intro/intro-480p.mp4";
const POSTER_SRC = "/intro/intro-poster.jpg";

const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";
const SETTLE_MS = 1100;
const LOAD_TIMEOUT_MS = 4000;
const TARGET_TIMEOUT_MS = 1500;

/** Marca <html data-intro> se a abertura deve aparecer nesta rota, nesta aba. */
export function IntroBootScript({ paths }: { paths: readonly string[] }) {
  const script = `(function(){try{var p=location.pathname.replace(/\\/+$/,"")||"/";if(${JSON.stringify(paths)}.indexOf(p)<0)return;if(sessionStorage.getItem("${INTRO_STORAGE_KEY}"))return;if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;var c=navigator.connection;if(c&&c.saveData)return;document.documentElement.setAttribute("data-intro","");}catch(e){}})();`;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}

type Phase = "playing" | "settling" | "done";

/**
 * @param homePath rota da página inicial: aberta lá, a abertura troca a rota de baixo por
 *   `destination` enquanto o vídeo cobre a tela.
 */
export function IntroVideo({ homePath, destination }: { homePath: string; destination: string }) {
  const router = useRouter();
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const finishing = useRef(false);
  const [phase, setPhase] = useState<Phase>("playing");

  const close = useCallback(() => {
    try {
      sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
    } catch {
      // Armazenamento bloqueado: a abertura só volta a aparecer ao recarregar.
    }
    document.documentElement.removeAttribute("data-intro");
    document.documentElement.style.overflow = "";
    setPhase("done");
  }, []);

  const finish = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    setPhase("settling");
    const stage = stageRef.current;
    const video = videoRef.current;
    const veil = veilRef.current;
    if (!stage || !video || !veil) return close();
    video.pause();

    // Espera o palco da tela de login existir (vindo da página inicial, a rota pode estar trocando).
    const target = await new Promise<HTMLElement | null>((resolve) => {
      const start = performance.now();
      const find = () => {
        const el = document.querySelector<HTMLElement>(`[${INTRO_TARGET_ATTRIBUTE}]`);
        if (el && el.getBoundingClientRect().width > 0) return resolve(el);
        if (performance.now() - start > TARGET_TIMEOUT_MS) return resolve(null);
        requestAnimationFrame(find);
      };
      find();
    });

    if (target) {
      const r = target.getBoundingClientRect();
      const options: KeyframeAnimationOptions = {
        duration: SETTLE_MS,
        easing: EASE,
        fill: "forwards",
      };
      // Encolhe o vídeo até o retângulo exato do palco...
      stage.animate(
        [
          { top: "0px", left: "0px", right: "0px", bottom: "0px" },
          {
            top: `${r.top}px`,
            left: `${r.left}px`,
            right: `${window.innerWidth - r.right}px`,
            bottom: `${window.innerHeight - r.bottom}px`,
          },
        ],
        options,
      );
      // ...e escurece até o mesmo tom do fundo dele.
      video.animate([{ opacity: 1 }, { opacity: 0.35 }], options);
      veil.animate([{ opacity: 0 }, { opacity: 1 }], options);
      await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    }
    // Por baixo está a mesma imagem (último quadro do vídeo): a troca não aparece.
    await stage.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: target ? 350 : 600,
      easing: "ease-out",
      fill: "forwards",
    }).finished;
    close();
  }, [close]);

  // Liga a abertura só se o IntroBootScript marcou <html data-intro>; sem ele, o contêiner
  // continua oculto pelo CSS. Reprodução, progresso e salvaguardas (autoplay bloqueado, vídeo
  // que não carrega).
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !document.documentElement.hasAttribute("data-intro")) return;
    document.documentElement.style.overflow = "hidden";
    skipRef.current?.focus();
    if (window.location.pathname === homePath) router.replace(destination);

    if (!video.getAttribute("src")) {
      video.src = window.matchMedia("(max-width: 768px)").matches ? VIDEO_SRC_SMALL : VIDEO_SRC;
    }
    const timeout = window.setTimeout(() => {
      if (video.currentTime === 0) void finish();
    }, LOAD_TIMEOUT_MS);
    video.play().catch(() => void finish());
    const onProgress = () => {
      if (progressRef.current && video.duration) {
        progressRef.current.style.transform = `scaleX(${video.currentTime / video.duration})`;
      }
    };
    const onEnd = () => void finish();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") void finish();
    };
    video.addEventListener("timeupdate", onProgress);
    video.addEventListener("ended", onEnd);
    video.addEventListener("error", onEnd);
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timeout);
      video.removeEventListener("timeupdate", onProgress);
      video.removeEventListener("ended", onEnd);
      video.removeEventListener("error", onEnd);
      window.removeEventListener("keydown", onKey);
    };
  }, [finish, router, homePath, destination]);

  if (phase === "done") return null;

  return (
    <div
      ref={stageRef}
      className="mf-intro dark"
      role="dialog"
      aria-modal="true"
      aria-label="Abertura do MeuFinanceiro"
      data-phase={phase}
    >
      <video
        ref={videoRef}
        className="mf-intro__video"
        muted
        playsInline
        preload="auto"
        poster={POSTER_SRC}
        aria-hidden
      />
      <div ref={veilRef} className="mf-intro__veil" aria-hidden />
      <div className="mf-intro__track" aria-hidden>
        <div ref={progressRef} className="mf-intro__progress" />
      </div>
      <button ref={skipRef} type="button" className="mf-intro__skip" onClick={() => void finish()}>
        Pular introdução
      </button>
    </div>
  );
}

"use client";

// "Lançar por voz": ouve uma frase com o reconhecimento de voz do navegador (Web Speech API),
// pede à Server Action que a interprete e abre /movimentacoes/nova preenchido para conferir.
// Nada é salvo aqui. Sem suporte no navegador (Firefox, por exemplo), o mesmo fluxo começa por
// um campo de texto.
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { cn } from "cn";

import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";

import { interpretSpokenEntry } from "../application/voice-actions";
import { SPOKEN_PHRASE_MAX_LENGTH } from "../domain/spoken-draft";

import { MicrophoneIcon } from "./microphone-icon";
import { saveSpokenDraft } from "./spoken-draft-store";

const NEW_TRANSACTION_PATH = "/movimentacoes/nova";
export const VOICE_ENTRY_LABEL = "Lançar por voz";

// Tipos mínimos da Web Speech API (não fazem parte do lib.dom do TypeScript).
type RecognitionAlternative = { transcript: string };
type RecognitionResult = ArrayLike<RecognitionAlternative> & { isFinal: boolean };
type RecognitionEvent = { results: ArrayLike<RecognitionResult> };
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionConstructor = new () => Recognition;

function recognitionConstructor(): RecognitionConstructor | null {
  const w = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const ERROR_MESSAGES: Readonly<Record<string, string>> = {
  "not-allowed":
    "O navegador não tem permissão para usar o microfone. Libere o microfone nas configurações do site ou escreva o lançamento.",
  "service-not-allowed":
    "O navegador não liberou o serviço de voz. Libere o microfone nas configurações do site ou escreva o lançamento.",
  "no-speech": "Não ouvi nada. Toque em “Tentar de novo” e fale perto do microfone.",
  network:
    "Sem conexão com o serviço de voz do navegador. Verifique a internet ou escreva o lançamento.",
  "audio-capture": "Nenhum microfone encontrado. Conecte um ou escreva o lançamento.",
};
const GENERIC_ERROR = "Não foi possível ouvir agora. Tente de novo ou escreva o lançamento.";
const OFFLINE_ERROR = "Sem conexão com o MeuFinanceiro. Verifique a internet e tente de novo.";

type Phase =
  | { name: "idle" }
  | { name: "listening"; transcript: string }
  | { name: "typing" }
  | { name: "interpreting"; transcript: string }
  | { name: "error"; message: string };

type Variant = "sidebar" | "bottom" | "page";

export function VoiceEntryButton({ variant, className }: { variant: Variant; className?: string }) {
  const router = useRouter();
  const ids = { title: useId(), transcript: useId(), input: useId(), note: useId() };
  const [phase, setPhase] = useState<Phase>({ name: "idle" });
  const [typed, setTyped] = useState("");
  const [, startTransition] = useTransition();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<Recognition | null>(null);
  const heardRef = useRef({ final: "", latest: "", error: null as string | null });

  const listening = phase.name === "listening";
  const open = phase.name !== "idle";

  // Para de ouvir se o componente sair da tela.
  useEffect(() => () => recognitionRef.current?.abort(), []);

  // Ao abrir ou mudar de estado, o foco vai para a primeira ação do painel.
  useEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return;
    const target =
      panel.querySelector<HTMLElement>("input") ??
      panel.querySelector<HTMLElement>("[data-autofocus]") ??
      panel.querySelector<HTMLElement>("button");
    target?.focus();
  }, [open, phase.name]);

  const close = () => {
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setPhase({ name: "idle" });
    triggerRef.current?.focus();
  };

  const interpret = (phrase: string) => {
    setPhase({ name: "interpreting", transcript: phrase });
    startTransition(async () => {
      let result: Awaited<ReturnType<typeof interpretSpokenEntry>>;
      try {
        result = await interpretSpokenEntry(phrase);
      } catch {
        setPhase({ name: "error", message: OFFLINE_ERROR });
        return;
      }
      if (!result.ok) {
        setPhase({ name: "error", message: result.error });
        return;
      }
      saveSpokenDraft(result.draft);
      setPhase({ name: "idle" });
      setTyped("");
      if (window.location.pathname !== NEW_TRANSACTION_PATH) router.push(NEW_TRANSACTION_PATH);
    });
  };

  const listen = () => {
    const Recognition = recognitionConstructor();
    if (!Recognition) {
      setPhase({ name: "typing" });
      return;
    }
    const recognition = new Recognition();
    recognition.lang = "pt-BR";
    recognition.interimResults = true;
    recognition.continuous = false; // uma frase por vez: para no silêncio
    recognition.maxAlternatives = 1;
    heardRef.current = { final: "", latest: "", error: null };

    recognition.onresult = (event) => {
      let final = "";
      let interim = "";
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result?.[0]?.transcript ?? "";
        if (result?.isFinal) final += text;
        else interim += text;
      }
      const latest = `${final}${interim}`.replace(/\s+/g, " ").trim();
      heardRef.current = { ...heardRef.current, final: final.trim(), latest };
      setPhase({ name: "listening", transcript: latest });
    };
    recognition.onerror = (event) => {
      heardRef.current = { ...heardRef.current, error: event.error };
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return; // cancelado ou substituído
      recognitionRef.current = null;
      const { final, latest, error } = heardRef.current;
      if (error === "aborted") return;
      if (error === "language-not-supported") {
        setPhase({ name: "typing" });
        return;
      }
      if (error && error !== "no-speech") {
        setPhase({ name: "error", message: ERROR_MESSAGES[error] ?? GENERIC_ERROR });
        return;
      }
      const phrase = (final || latest).slice(0, SPOKEN_PHRASE_MAX_LENGTH);
      if (!phrase) {
        setPhase({ name: "error", message: ERROR_MESSAGES["no-speech"] ?? GENERIC_ERROR });
        return;
      }
      interpret(phrase);
    };

    try {
      recognition.start();
      recognitionRef.current = recognition;
      setPhase({ name: "listening", transcript: "" });
    } catch {
      setPhase({ name: "error", message: GENERIC_ERROR });
    }
  };

  const onTrigger = () => {
    if (listening) recognitionRef.current?.stop();
    else if (open) close();
    else listen();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={onTrigger}
        aria-pressed={listening}
        aria-label={variant === "bottom" ? VOICE_ENTRY_LABEL : undefined}
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center gap-2 rounded-md border text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          listening
            ? "border-primary bg-accent text-accent-foreground"
            : "border-input bg-card text-foreground hover:bg-muted",
          variant === "bottom" ? "size-11" : "h-11 px-4",
          className,
        )}
      >
        {listening && <ListeningPulse />}
        <MicrophoneIcon />
        {variant !== "bottom" && <span>{VOICE_ENTRY_LABEL}</span>}
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-labelledby={ids.title}
            aria-describedby={ids.note}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.stopPropagation();
                close();
              }
            }}
            className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 mx-auto grid max-w-md gap-4 rounded-xl border bg-popover p-4 text-popover-foreground shadow-lg md:bottom-8"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id={ids.title} className="text-base font-semibold">
                {VOICE_ENTRY_LABEL}
              </h2>
              <Button type="button" variant="ghost" className="h-11 px-3" onClick={close}>
                Fechar
              </Button>
            </div>

            {(phase.name === "listening" || phase.name === "interpreting") && (
              <div className="grid gap-3">
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  {phase.name === "listening" ? (
                    <>
                      <span className="relative inline-flex size-2.5">
                        <ListeningPulse />
                        <span className="relative size-2.5 rounded-full bg-primary" />
                      </span>
                      Ouvindo… fale o lançamento numa frase.
                    </>
                  ) : (
                    "Interpretando…"
                  )}
                </p>
                <p
                  id={ids.transcript}
                  aria-live="polite"
                  className={cn(
                    "min-h-12 rounded-lg bg-muted px-3 py-2.5 text-base",
                    !phase.transcript && "text-muted-foreground",
                  )}
                >
                  {phase.transcript || "Ex.: gastei 35 reais no mercado"}
                </p>
                {phase.name === "listening" && (
                  <div className="grid grid-cols-2 gap-2">
                    <Button type="button" variant="outline" className="h-11" onClick={close}>
                      Cancelar
                    </Button>
                    <Button
                      type="button"
                      className="h-11"
                      data-autofocus
                      onClick={() => recognitionRef.current?.stop()}
                    >
                      Concluir
                    </Button>
                  </div>
                )}
              </div>
            )}

            {phase.name === "error" && (
              <div className="grid gap-3">
                <p
                  role="alert"
                  className="rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
                >
                  {phase.message}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    onClick={() => setPhase({ name: "typing" })}
                  >
                    Escrever
                  </Button>
                  <Button type="button" className="h-11" data-autofocus onClick={listen}>
                    Tentar de novo
                  </Button>
                </div>
              </div>
            )}

            {phase.name === "typing" && (
              <form
                className="grid gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  const phrase = typed.replace(/\s+/g, " ").trim();
                  if (phrase) interpret(phrase);
                }}
              >
                <label htmlFor={ids.input} className="text-sm font-medium">
                  Escreva como falaria: gastei 35 no mercado
                </label>
                <div className="flex gap-2">
                  <Input
                    id={ids.input}
                    value={typed}
                    onChange={(event) => setTyped(event.target.value)}
                    maxLength={SPOKEN_PHRASE_MAX_LENGTH}
                    autoComplete="off"
                    enterKeyHint="go"
                    className="h-11 flex-1"
                  />
                  <Button type="submit" className="h-11 px-4" disabled={!typed.trim()}>
                    Interpretar
                  </Button>
                </div>
              </form>
            )}

            <p id={ids.note} className="text-xs text-muted-foreground">
              {phase.name === "typing"
                ? "Nada é salvo antes de você conferir e tocar em “Salvar”."
                : "O áudio é processado pelo serviço de voz do seu navegador."}
            </p>
          </div>,
          document.body,
        )}
    </>
  );
}

/** Pulso de "ouvindo". Com "reduzir movimento", fica só o estado estático. */
function ListeningPulse() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 rounded-[inherit] bg-primary/30 motion-safe:animate-ping motion-reduce:hidden"
    />
  );
}

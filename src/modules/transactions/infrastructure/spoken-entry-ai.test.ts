// Fallback de IA do lançamento por voz, sem rede: o fetch é simulado. Confere o que sai do
// servidor (só a frase e os nomes das categorias), o formato pedido e que falhas viram null.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { guessSpokenEntry, isSpokenEntryAiEnabled } from "./spoken-entry-ai";

const CATEGORIES = [
  { kind: "expense" as const, name: "Pets" },
  { kind: "income" as const, name: "Salário" },
];

function toolResponse(input: unknown, stopReason = "tool_use") {
  return new Response(
    JSON.stringify({
      id: "msg_teste",
      type: "message",
      role: "assistant",
      model: "claude-haiku-5-5",
      content: [{ type: "tool_use", id: "toolu_teste", name: "registrar_lancamento", input }],
      stop_reason: stopReason,
      stop_sequence: null,
      usage: { input_tokens: 10, output_tokens: 10 },
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}

describe("guessSpokenEntry", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubEnv("VOICE_AI_FALLBACK", "on");
    vi.stubEnv("ANTHROPIC_API_KEY", "chave-de-teste");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("fica desligado sem a flag ou sem a chave", async () => {
    vi.stubEnv("VOICE_AI_FALLBACK", "");
    expect(isSpokenEntryAiEnabled()).toBe(false);
    vi.stubEnv("VOICE_AI_FALLBACK", "on");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(isSpokenEntryAiEnabled()).toBe(false);
    expect(await guessSpokenEntry("gastei 30 com o cachorro", CATEGORIES)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("envia só a frase e os nomes das categorias, com a ferramenta forçada", async () => {
    fetchMock.mockResolvedValue(
      toolResponse({ kind: "expense", amount_cents: 3000, category: "Pets" }),
    );
    const guess = await guessSpokenEntry("gastei trinta com o cachorro", CATEGORIES);
    expect(guess).toEqual({ kind: "expense", amountCents: 3000, categoryName: "Pets" });

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toBe("https://api.anthropic.com/v1/messages");
    const body = JSON.parse(String(init?.body)) as Record<string, unknown> & {
      messages: { content: string }[];
    };
    expect(body).toMatchObject({
      model: "claude-haiku-5-5",
      tool_choice: { type: "tool", name: "registrar_lancamento" },
      thinking: { type: "disabled" },
    });
    expect(body.messages).toHaveLength(1);
    expect(JSON.parse(body.messages[0]?.content ?? "")).toEqual({
      frase: "gastei trinta com o cachorro",
      categorias: { expense: ["Pets"], income: ["Salário"] },
    });
  });

  it("resposta fora do formato ou recusa viram null", async () => {
    fetchMock.mockResolvedValueOnce(toolResponse({ kind: "talvez", amount_cents: "30" }));
    expect(await guessSpokenEntry("frase", CATEGORIES)).toBeNull();
    fetchMock.mockResolvedValueOnce(
      toolResponse({ kind: "expense", amount_cents: 1, category: null }, "refusal"),
    );
    expect(await guessSpokenEntry("frase", CATEGORIES)).toBeNull();
  });

  it("erro de rede vira null e o log não leva a frase", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect(await guessSpokenEntry("gastei 30 segredo-da-frase", CATEGORIES)).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).not.toContain("segredo-da-frase");
  });
});

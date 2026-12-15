import { describe, expect, it } from "vitest";

import { AttemptLimiter } from "./attempt-limiter";

const MIN = 60_000;

describe("AttemptLimiter", () => {
  it("permite até o máximo dentro da janela e bloqueia a seguinte", () => {
    const limiter = new AttemptLimiter({ max: 3, windowMs: 10 * MIN });
    for (let i = 0; i < 3; i++) expect(limiter.consume("ip", i * MIN).allowed).toBe(true);
    const blocked = limiter.consume("ip", 3 * MIN);
    expect(blocked).toEqual({ allowed: false, retryAfterMs: 7 * MIN });
  });

  it("libera quando a tentativa mais antiga sai da janela (deslizante)", () => {
    const limiter = new AttemptLimiter({ max: 2, windowMs: 10 * MIN });
    limiter.consume("ip", 0);
    limiter.consume("ip", 5 * MIN);
    expect(limiter.check("ip", 9 * MIN).allowed).toBe(false);
    expect(limiter.check("ip", 10 * MIN).allowed).toBe(true);
    limiter.consume("ip", 10 * MIN);
    expect(limiter.check("ip", 11 * MIN).allowed).toBe(false);
  });

  it("tentativa bloqueada não conta (consume não registra o que recusou)", () => {
    const limiter = new AttemptLimiter({ max: 1, windowMs: 10 * MIN });
    limiter.consume("ip", 0);
    for (let i = 1; i < 9; i++) limiter.consume("ip", i * MIN);
    expect(limiter.check("ip", 10 * MIN).allowed).toBe(true);
  });

  it("chaves são independentes", () => {
    const limiter = new AttemptLimiter({ max: 1, windowMs: MIN });
    limiter.consume("a", 0);
    expect(limiter.check("a", 1).allowed).toBe(false);
    expect(limiter.check("b", 1).allowed).toBe(true);
  });

  it("check não registra; record e reset funcionam", () => {
    const limiter = new AttemptLimiter({ max: 2, windowMs: MIN });
    for (let i = 0; i < 5; i++) limiter.check("k", i);
    expect(limiter.check("k", 10).allowed).toBe(true);
    limiter.record("k", 10);
    limiter.record("k", 11);
    expect(limiter.check("k", 12).allowed).toBe(false);
    limiter.reset("k");
    expect(limiter.check("k", 12).allowed).toBe(true);
  });

  it("limita a memória: chaves expiradas saem primeiro, depois as mais antigas", () => {
    const limiter = new AttemptLimiter({ max: 5, windowMs: MIN, maxKeys: 3 });
    limiter.record("velha", 0);
    limiter.record("a", 2 * MIN);
    limiter.record("b", 2 * MIN);
    limiter.record("c", 2 * MIN); // 4 chaves: "velha" expirou e sai
    expect(limiter.size).toBe(3);
    limiter.record("d", 2 * MIN + 1); // ninguém expirou: sai a de atividade mais antiga ("a")
    expect(limiter.size).toBe(3);
    limiter.record("a", 2 * MIN + 2);
    expect(limiter.check("a", 2 * MIN + 3).allowed).toBe(true);
  });

  it("recusa configuração inválida", () => {
    expect(() => new AttemptLimiter({ max: 0, windowMs: MIN })).toThrow();
    expect(() => new AttemptLimiter({ max: 1, windowMs: 0 })).toThrow();
  });
});

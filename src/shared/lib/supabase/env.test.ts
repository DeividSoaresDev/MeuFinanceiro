import { describe, expect, it } from "vitest";

import { MissingSupabaseEnvError, readSupabaseEnv } from "./env";

describe("readSupabaseEnv", () => {
  it("aceita URL https e devolve só a origem", () => {
    expect(
      readSupabaseEnv({ url: "https://abc.supabase.co/", publishableKey: "sb_publishable_x" }),
    ).toEqual({ url: "https://abc.supabase.co", publishableKey: "sb_publishable_x" });
  });

  it("aceita http apenas para localhost", () => {
    expect(readSupabaseEnv({ url: "http://127.0.0.1:54321", publishableKey: "k" }).url).toBe(
      "http://127.0.0.1:54321",
    );
    expect(() => readSupabaseEnv({ url: "http://abc.supabase.co", publishableKey: "k" })).toThrow(
      /https/,
    );
  });

  it("lista as variáveis ausentes, sem expor valores", () => {
    expect(() => readSupabaseEnv({ url: undefined, publishableKey: "" })).toThrow(
      MissingSupabaseEnvError,
    );
    expect(() => readSupabaseEnv({ url: undefined, publishableKey: "" })).toThrow(
      /NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/,
    );
  });

  it("recusa URL inválida", () => {
    expect(() => readSupabaseEnv({ url: "não é url", publishableKey: "k" })).toThrow(/URL válida/);
  });
});

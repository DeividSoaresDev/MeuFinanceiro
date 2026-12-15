// Modelos de e-mail do Supabase Auth (supabase/templates): o link precisa bater com o que
// /auth/confirmar aceita, nunca apontar para fora do app e manter o texto coerente com a
// configuração (validade). O envio real não é testável aqui: ver tests/e2e/real/README.md.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { AUTH_CONFIRM_PATH, RESET_PASSWORD_PATH } from "./domain/route-access";
import { authLinkSchema } from "./schemas";

const ROOT = path.resolve(__dirname, "../../..");
const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");

const TEMPLATES = {
  confirmation: { file: "supabase/templates/confirmation.html", type: "email", next: undefined },
  recovery: {
    file: "supabase/templates/recovery.html",
    type: "recovery",
    next: RESET_PASSWORD_PATH,
  },
} as const;

/** Todos os href do modelo, com as variáveis do Go trocadas por valores de exemplo. */
function links(html: string): URL[] {
  return [...html.matchAll(/href="([^"]+)"/g)].map(
    (m) =>
      new URL(
        (m[1] ?? "")
          .replaceAll("&amp;", "&")
          .replaceAll("{{ .SiteURL }}", "https://app.exemplo.test")
          .replaceAll("{{ .TokenHash }}", "abc123"),
      ),
  );
}

describe.each(Object.entries(TEMPLATES))("modelo %s", (_name, template) => {
  const html = read(template.file);

  it("em português, com a marca", () => {
    expect(html).toContain('lang="pt-BR"');
    expect(html).toContain("MeuFinanceiro");
  });

  it("todo link vai para /auth/confirmar do próprio app, com token_hash válido para o schema", () => {
    const found = links(html);
    expect(found.length).toBeGreaterThan(0);
    for (const url of found) {
      expect(url.origin).toBe("https://app.exemplo.test");
      expect(url.pathname).toBe(AUTH_CONFIRM_PATH);
      expect(url.searchParams.get("type")).toBe(template.type);
      expect(url.searchParams.get("next") ?? undefined).toBe(template.next);
      expect(authLinkSchema.safeParse(Object.fromEntries(url.searchParams)).success).toBe(true);
    }
  });

  it("o endereço para copiar e colar é o mesmo do botão", () => {
    const href = /href="([^"]+)"/.exec(html)?.[1] ?? "";
    expect(href).not.toBe("");
    // Uma vez no href e outra no texto visível.
    expect(html.split(href).length - 1).toBe(2);
  });

  it("sem URL fixa: só {{ .SiteURL }}", () => {
    expect(html.match(/https?:\/\//g) ?? []).toEqual([]);
  });

  it("a validade escrita no texto (1 hora) bate com otp_expiry do config.jsonc", () => {
    const expiry = /"otp_expiry":\s*(\d+)/.exec(read("supabase/config.jsonc"))?.[1];
    expect(expiry).toBe("3600");
    expect(html).toMatch(/1 hora/);
  });
});

it("os assuntos do config.jsonc apontam para estes arquivos", () => {
  const config = read("supabase/config.jsonc");
  for (const template of Object.values(TEMPLATES)) {
    expect(config).toContain(`"content_path": "./${template.file}"`);
  }
});

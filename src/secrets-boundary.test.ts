// Fronteira das chaves do Supabase (CLAUDE.md, "Segurança"):
// - o app usa SOMENTE a URL e a chave publicável; a secret/service_role key nunca entra em src/;
// - nenhum arquivo versionado contém algo com cara de chave secreta ou JWT;
// - .env.example é só um modelo, sem valores.
// A chave administrativa existe apenas no ambiente local dos testes E2E reais
// (tests/e2e/real, arquivo .env.e2e.local, não versionado) e nunca chega ao navegador.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SELF = path.relative(ROOT, fileURLToPath(import.meta.url)).replaceAll("\\", "/");

/** Variáveis de ambiente que o código do app pode ler. Uma nova exige decisão consciente. */
const ALLOWED_ENV = new Set([
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "APP_URL",
  // Lançamento por voz: fallback opcional com IA, só no servidor (transactions/infrastructure).
  "VOICE_AI_FALLBACK",
  "ANTHROPIC_API_KEY",
  "NODE_ENV",
  "TEST_TZ",
]);

const SECRET_PATTERNS: readonly { name: string; pattern: RegExp }[] = [
  { name: "secret key do Supabase", pattern: /sb_secret_[A-Za-z0-9_-]{8,}/ },
  { name: "chave publicável real", pattern: /sb_publishable_[A-Za-z0-9_-]{8,}/ },
  { name: "JWT", pattern: /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ },
  { name: "chave privada", pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: "chave da API da Anthropic", pattern: /sk-ant-[A-Za-z0-9_-]{8,}/ },
];

function trackedFiles(): string[] {
  const output = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    {
      cwd: ROOT,
      encoding: "utf8",
    },
  );
  return output.split("\0").filter((file) => file && file !== "package-lock.json");
}

export function envReads(source: string): string[] {
  return [...source.matchAll(/process\.env\.([A-Za-z_][A-Za-z0-9_]*)/g)].map((m) => m[1] ?? "");
}

export function secretsIn(source: string): string[] {
  return SECRET_PATTERNS.filter(({ pattern }) => pattern.test(source)).map(({ name }) => name);
}

describe("fronteira das chaves", () => {
  const files = trackedFiles();

  it("o código do app só lê as variáveis de ambiente permitidas", () => {
    const violations = files
      .filter((f) => f.startsWith("src/") && /\.(ts|tsx)$/.test(f) && f !== SELF)
      .flatMap((f) =>
        envReads(readFileSync(path.join(ROOT, f), "utf8"))
          .filter((name) => !ALLOWED_ENV.has(name))
          .map((name) => `${f}: process.env.${name}`),
      );
    expect(violations).toEqual([]);
  });

  it("nenhuma variável NEXT_PUBLIC_ carrega segredo", () => {
    for (const name of ALLOWED_ENV) {
      if (name.startsWith("NEXT_PUBLIC_")) expect(name).not.toMatch(/SECRET|SERVICE|PASSWORD/);
    }
  });

  it("nenhum arquivo do repositório contém chave, JWT ou chave privada", () => {
    const violations = files
      .filter((f) => f !== SELF && !/\.(png|jpg|jpeg|gif|webp|ico|woff2?)$/.test(f))
      .flatMap((f) => secretsIn(readFileSync(path.join(ROOT, f), "utf8")).map((s) => `${f}: ${s}`));
    expect(violations).toEqual([]);
  });

  it("arquivos .env reais não são versionados; .env.example não tem valores", () => {
    expect(files.filter((f) => /(^|\/)\.env/.test(f))).toEqual([".env.example"]);
    const filled = readFileSync(path.join(ROOT, ".env.example"), "utf8")
      .split("\n")
      .filter((line) => /^[A-Z_]+=\S/.test(line.trim()));
    expect(filled).toEqual([]);
  });

  describe("controle negativo", () => {
    it("detecta leitura de variável não permitida", () => {
      expect(envReads("const k = process.env.SUPABASE_SECRET_KEY;")).toEqual([
        "SUPABASE_SECRET_KEY",
      ]);
    });

    it("detecta chaves e JWT", () => {
      expect(secretsIn("sb_secret_abcdefghijkl")).toEqual(["secret key do Supabase"]);
      expect(secretsIn("sb_publishable_abcdefghijkl")).toEqual(["chave publicável real"]);
      expect(
        secretsIn("eyJhbGciOiJIUzI1NiJ9x.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijklmnop"),
      ).toEqual(["JWT"]);
      expect(secretsIn("-----BEGIN PRIVATE KEY-----")).toEqual(["chave privada"]);
      expect(secretsIn("sk-ant-api03-abcdefghijkl")).toEqual(["chave da API da Anthropic"]);
      expect(secretsIn("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=")).toEqual([]);
    });
  });
});

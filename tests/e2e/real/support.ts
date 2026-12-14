// Apoio dos testes E2E REAIS (contra o projeto Supabase de DESENVOLVIMENTO).
//
// Segurança:
// - A chave administrativa (SUPABASE_SECRET_KEY) fica só em .env.e2e.local (não versionado) e é
//   lida SOMENTE por adminClient(), chamado no setup/teardown — processos de teste em Node,
//   nunca o servidor do app nem o navegador.
// - Os usuários de teste são criados e apagados pela Admin API oficial do Supabase Auth
//   (auth.admin.createUser/deleteUser), nunca por SQL nas tabelas internas.
// - Trava contra o projeto errado: E2E_SUPABASE_PROJECT_REF precisa bater com a URL, e só são
//   apagadas contas do domínio de teste.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { expect, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "../../../src/shared/types/database.types";

export const ROOT = path.resolve(__dirname, "../../..");
export const AUTH_DIR = path.join(ROOT, "tests/e2e/.auth");
export const USERS_FILE = path.join(AUTH_DIR, "users.json");
export const storageStateFor = (user: TestUserKey) => path.join(AUTH_DIR, `${user}.json`);

export const TEST_EMAIL_DOMAIN = "meufinanceiro.test";
export const TEST_USERS = {
  a: { email: `e2e-usuario-a@${TEST_EMAIL_DOMAIN}`, displayName: "Usuário A (fictício)" },
  b: { email: `e2e-usuario-b@${TEST_EMAIL_DOMAIN}`, displayName: "Usuário B (fictício)" },
} as const;
export type TestUserKey = keyof typeof TEST_USERS;
export type Credentials = Record<TestUserKey, { id: string; email: string; password: string }>;

/** Lê um arquivo .env sem colocar nada em process.env (não vaza para outros processos). */
function readEnvFile(file: string): Record<string, string> {
  const full = path.join(ROOT, file);
  if (!existsSync(full)) return {};
  const entries: Record<string, string> = {};
  for (const line of readFileSync(full, "utf8").split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (match?.[1]) entries[match[1]] = (match[2] ?? "").replace(/^(['"])(.*)\1$/, "$2");
  }
  return entries;
}

export function publicEnv(): { url: string; publishableKey: string } {
  const env = { ...readEnvFile(".env.local"), ...readEnvFile(".env.e2e.local") };
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    throw new Error("Configure NEXT_PUBLIC_SUPABASE_URL e a chave publicável em .env.local.");
  }
  return { url, publishableKey };
}

const NO_SESSION_STORAGE = { auth: { persistSession: false, autoRefreshToken: false } };

/** Cliente com a chave administrativa. Só para setup/teardown dos usuários de teste. */
export function adminClient(): SupabaseClient<Database> {
  const e2e = readEnvFile(".env.e2e.local");
  const secretKey = e2e.SUPABASE_SECRET_KEY;
  const expectedRef = e2e.E2E_SUPABASE_PROJECT_REF;
  if (!secretKey || !expectedRef) {
    throw new Error(
      "Configure SUPABASE_SECRET_KEY e E2E_SUPABASE_PROJECT_REF em .env.e2e.local " +
        "(ver tests/e2e/real/README.md).",
    );
  }
  const { url } = publicEnv();
  if (new URL(url).hostname !== `${expectedRef}.supabase.co`) {
    throw new Error(
      "A URL do Supabase em .env.local não é do projeto de desenvolvimento declarado em " +
        "E2E_SUPABASE_PROJECT_REF. Testes reais interrompidos por segurança.",
    );
  }
  return createClient<Database>(url, secretKey, NO_SESSION_STORAGE);
}

/** Cliente como o navegador teria: chave publicável, sem sessão (visitante). */
export function anonClient(): SupabaseClient<Database> {
  const { url, publishableKey } = publicEnv();
  return createClient<Database>(url, publishableKey, NO_SESSION_STORAGE);
}

/** Cliente autenticado como um dos usuários de teste (login oficial com e-mail e senha). */
export async function userClient(user: TestUserKey): Promise<SupabaseClient<Database>> {
  const credentials = readCredentials()[user];
  const client = anonClient();
  const { error } = await client.auth.signInWithPassword({
    email: credentials.email,
    password: credentials.password,
  });
  if (error) throw new Error(`Login do usuário de teste ${user} falhou (${error.code}).`);
  return client;
}

export function readCredentials(): Credentials {
  if (!existsSync(USERS_FILE)) {
    throw new Error("Usuários de teste não preparados: rode npm run test:e2e:real.");
  }
  return JSON.parse(readFileSync(USERS_FILE, "utf8")) as Credentials;
}

export function writeCredentials(credentials: Credentials) {
  mkdirSync(AUTH_DIR, { recursive: true });
  writeFileSync(USERS_FILE, JSON.stringify(credentials, null, 2), { mode: 0o600 });
}

/** Ids dos usuários de teste existentes (só do domínio de teste). */
export async function findTestUsers(admin: SupabaseClient<Database>): Promise<string[]> {
  const ids: string[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) {
      // Código, status e tipo do erro: ajudam a diagnosticar sem expor a chave ou dados.
      throw new Error(
        `Falha ao listar usuários de teste (${error.code ?? error.name}, status ${error.status ?? "?"}: ${error.message}).`,
      );
    }
    for (const user of data.users) {
      if (user.email?.endsWith(`@${TEST_EMAIL_DOMAIN}`)) ids.push(user.id);
    }
    if (data.users.length < 200) break;
  }
  return ids;
}

/** Apaga os usuários de teste; os dados deles saem junto (ON DELETE CASCADE). */
export async function deleteTestUsers(admin: SupabaseClient<Database>) {
  for (const id of await findTestUsers(admin)) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw new Error(`Falha ao apagar usuário de teste (${error.code}).`);
  }
}

/**
 * A página cabe na largura da janela, sem rolagem horizontal. No celular, rolagem horizontal
 * desloca a área visível e faz toques caírem no elemento errado. Se falhar, a mensagem lista os
 * elementos mais internos que passam da borda.
 */
export async function expectNoHorizontalOverflow(page: Page, label: string) {
  const width = page.viewportSize()?.width ?? 0;
  const { overflow, culprits } = await page.evaluate((viewport) => {
    const extra = Math.max(0, document.documentElement.scrollWidth - viewport);
    if (extra === 0) return { overflow: extra, culprits: [] };
    // Ignora o que está dentro de um quadro com rolagem própria (overflow-x-auto): ali, passar
    // da borda é o esperado e não estica a página.
    const clipped = (el: Element) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (getComputedStyle(p).overflowX !== "visible") return true;
      }
      return false;
    };
    const wide = [...document.querySelectorAll("body *")].filter(
      (el) => el.getBoundingClientRect().right > viewport + 0.5 && !clipped(el),
    );
    const innermost = wide.filter((el) => !wide.some((o) => o !== el && el.contains(o)));
    return {
      overflow: extra,
      culprits: innermost.slice(0, 5).map((el) => {
        const cls = (el.getAttribute("class") ?? "").slice(0, 80);
        const text = (el.textContent ?? "").trim().slice(0, 30);
        return `<${el.tagName.toLowerCase()} class="${cls}"> "${text}"`;
      }),
    };
  }, width);
  expect(overflow, `${label}:\n${culprits.join("\n")}`).toBe(0);
}

/** Texto único por teste, para não colidir entre testes paralelos (desktop × celular). */
export function uniqueToken(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

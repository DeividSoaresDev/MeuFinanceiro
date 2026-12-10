# MeuFinanceiro

Aplicação web de gestão financeira pessoal (Next.js + TypeScript + Supabase).

> Em desenvolvimento. Regras, decisões de arquitetura e etapas estão em [`CLAUDE.md`](./CLAUDE.md).

## Requisitos

- Node.js 24+ e npm 11+

## Primeiros passos

```bash
npm install
npx playwright install chromium   # navegador para os testes E2E
cp .env.example .env.local        # preencher com o projeto Supabase de desenvolvimento
npm run dev
```

## Verificações

```bash
npm run check      # lint + typecheck + formatação + testes unitários
npm run test:e2e   # testes E2E (desktop e celular)
```

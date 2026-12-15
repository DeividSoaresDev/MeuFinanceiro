# Publicação do MeuFinanceiro (Supabase de produção + Vercel)

Roteiro da Etapa 5. Tudo no plano gratuito: Supabase Free e Vercel Hobby, com o domínio
gratuito `*.vercel.app`. Nenhum passo exige pagamento; se alguma tela pedir plano pago ou cartão,
pare.

## Ambientes

| Ambiente        | Supabase                                      | App                                                          |
| --------------- | --------------------------------------------- | ------------------------------------------------------------ |
| Desenvolvimento | `MeuFinanceiro` (`mfeiuavpnmtgrdnnxskz`)      | `npm run dev` (http://localhost:3000)                        |
| Produção        | `MeuFinanceiro-Prod` (`bylvhjvssxuwtqhiztkj`) | Vercel `meufinanceiro`: https://meufinanceiro-chi.vercel.app |

**Estado em 2026-12-14:** projeto de produção criado (plano gratuito, sa-east-1), seis migrações
aplicadas após dry-run (RLS nas 5 tabelas, advisors sem problema de segurança), Auth configurado
(Site URL, redirect, senha mínima 10, confirmação de e-mail, secure password change), Vercel com
as três variáveis, deploy em `gru1`, `test:e2e:prod-url` 40/40 e logs sem 5xx. Os modelos de
e-mail do repositório **não** estão no remoto (ver 1.3).

- **Nunca** usar o projeto de desenvolvimento como produção: os E2E reais criam e apagam
  usuários `@meufinanceiro.test` nele. Os dois projetos têm o mesmo schema (as mesmas migrações).
- O projeto antigo `MeuFinanceiro-Dev` (`nsptkwvcpjebbpmirsgd`, outra conta) não é usado.
- O CLI continua **vinculado ao desenvolvimento**. Comandos de produção usam
  `--remote=<ref-de-produção>` explicitamente.
- Plano gratuito do Supabase: projeto sem atividade por 7 dias é **pausado** (os dados ficam;
  reativa pelo painel). Sem backup automático diário: exporte quando quiser uma cópia
  (`npx supabase db dump --remote=<ref> --data-only -f backup.sql`, arquivo fora do git).

## 1. Supabase de produção

1. Criar o projeto (uma vez). A senha do banco é aleatória e fica só em `.env.prod.local`
   (não versionado):

   ```bash
   npx supabase projects create MeuFinanceiro-Prod --org-id <org> --region sa-east-1 \
     --db-password "<senha de .env.prod.local>"
   ```

2. Migrações: conferir antes (dry-run) e aplicar. São as mesmas seis do desenvolvimento, só
   aditivas (num projeto vazio não há dado a perder):

   ```bash
   npx supabase db push --remote=<ref> -p "<senha>" --dry-run
   npx supabase db push --remote=<ref> -p "<senha>"
   npx supabase db advisors --remote=<ref> --level info   # esperado: nenhum problema de segurança
   ```

3. Autenticação (painel → Authentication):
   - **URL Configuration**: _Site URL_ = `https://<projeto>.vercel.app`; _Redirect URLs_ =
     `https://<projeto>.vercel.app/auth/confirmar`.
   - **Providers → Email**: confirmação de e-mail ligada; "Secure password change" ligado;
     senha mínima 10 (igual a `supabase/config.jsonc` e `src/modules/auth/schemas.ts`).
     "Require current password" desligado (a redefinição de senha não tem a senha atual).
   - **Emails → Templates**: no plano gratuito com o envio padrão do Supabase, a API **recusa**
     trocar os modelos (`entitlement_required`). Ficam os modelos padrão (em inglês), cujo link
     passa pelo Supabase e volta a `/auth/confirmar?code=…`, que o app aceita
     (`exchangeCodeForSession`; o link precisa ser aberto no mesmo navegador do pedido). Com SMTP
     próprio, colar `supabase/templates/confirmation.html` ("Confirme seu e-mail no
     MeuFinanceiro") e `recovery.html` ("Redefinição de senha do MeuFinanceiro"), que usam
     `token_hash` e funcionam em qualquer navegador.
   - **SMTP**: o envio padrão do Supabase só entrega para endereços da equipe do projeto e tem
     limite de poucos e-mails por hora. Para outras pessoas se cadastrarem, configure um SMTP
     próprio (há opções gratuitas, ex.: Resend ou Brevo, com domínio verificado). Para uso
     pessoal com o seu e-mail de membro da equipe, o padrão funciona.
   - Pelo CLI, sem mexer no resto: **nunca** `config push` com o `config.jsonc` do repositório
     (valores de desenvolvimento local). Em vez disso, numa pasta temporária: `config pull
--remote=<ref> --workdir <tmp>` (cópia do estado remoto), editar só os campos de `auth`,
     `config diff` (deve listar só eles) e `config push --remote=<ref> --workdir <tmp>`. Foi
     assim que a produção foi configurada.

4. Chaves (painel → Project Settings → API Keys): copiar a **URL** e a **chave publicável**.
   A chave secreta (service_role/secret) **não** vai para a Vercel nem para lugar nenhum do app.

## 2. Vercel

Pré-requisito: `npx vercel login` (credencial do dono da conta; o login é interativo).

```bash
npx vercel link                       # cria/vincula o projeto (framework Next.js detectado)
npx vercel env add NEXT_PUBLIC_SUPABASE_URL production
npx vercel env add NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY production
npx vercel env add APP_URL production  # https://<projeto>.vercel.app (sem barra no fim)
npx vercel deploy --prod
```

- Só essas três variáveis (lista fechada em `src/secrets-boundary.test.ts`). Nada de secret key.
- Região das funções: `gru1` (São Paulo), perto do Supabase em sa-east-1 (`vercel.json`).
- Sem repositório remoto no git, o deploy é feito pelo CLI (envia o código local). Se um
  repositório no GitHub for criado depois, conecte-o em Project → Settings → Git.
- Domínio: o gratuito `https://<projeto>.vercel.app`. Se o nome mudar, atualize `APP_URL` e as
  URLs do Auth (passo 1.3) e faça um novo deploy.

## 3. Verificação depois do deploy

Automática (do seu computador, contra a URL publicada, sem dados): cabeçalhos de segurança e
CSP, `robots.txt`, telas públicas, rotas protegidas redirecionando:

```bash
npm run test:e2e:prod-url -- https://<projeto>.vercel.app
```

Manual, com a sua conta (o envio de e-mail não é testável de forma automática):

1. Criar conta com o seu e-mail → chega o e-mail de confirmação (modelo do MeuFinanceiro) → o link
   abre o painel já logado.
2. Sair e entrar de novo; "Esqueci minha senha" → e-mail de redefinição → nova senha funciona.
3. Lançar uma receita e uma despesa, editar, excluir; criar e arquivar uma categoria; definir um
   limite; conferir painel e histórico. No celular e no computador.
4. Vercel → Project → Logs: sem erros 500. Supabase → Logs (Auth e API): sem erros.

## Segurança em produção (o que já vem do código)

- CSP, HSTS, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP
  (`src/shared/lib/security-headers.ts`).
- Cookies de sessão `httpOnly`, `secure`, `SameSite=Lax` (`cookie-options.ts`).
- Limite de tentativas por IP e por e-mail em login, cadastro e recuperação
  (`auth-throttle.ts`), além do limite do próprio Supabase Auth.
- RLS em todas as tabelas; o app só usa a chave publicável e a sessão do usuário.
- `noindex` e `robots.txt` bloqueando buscadores.
- CAPTCHA (Turnstile) não está ligado: exige conta Cloudflare e chaves; o limite de tentativas
  cobre o uso pessoal. Para abrir o cadastro ao público, ligue CAPTCHA no Supabase Auth.

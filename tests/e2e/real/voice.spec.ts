// Lançamento por voz (src/modules/transactions/ui/voice-entry-button.tsx), contra o Supabase real
// com o usuário A, desktop e celular. O reconhecimento de voz do navegador é simulado: a página
// recebe um SpeechRecognition falso que "ouve" a frase do teste. O resto é o fluxo real:
// interpretação no servidor, formulário preenchido, "Salvar" e o painel.
import { expect, test, type Page } from "@playwright/test";

import { collectPageErrors, expectNoA11yViolations } from "../quality";
import { uniqueToken, userClient } from "./support";

type FakeSpeech =
  | { mode: "speak"; interim: string; final: string }
  | { mode: "error"; error: string }
  | { mode: "unsupported" };

/** Troca o reconhecimento de voz do navegador antes de a página carregar. */
async function fakeSpeech(page: Page, speech: FakeSpeech) {
  await page.addInitScript((config: FakeSpeech) => {
    type Handler<T> = ((event: T) => void) | null;
    class FakeRecognition {
      lang = "";
      interimResults = false;
      continuous = false;
      maxAlternatives = 1;
      onresult: Handler<unknown> = null;
      onerror: Handler<{ error: string }> = null;
      onend: (() => void) | null = null;
      private ended = false;
      private finish() {
        if (this.ended) return;
        this.ended = true;
        this.onend?.();
      }
      private result(text: string, isFinal: boolean) {
        const alternative = { transcript: text };
        this.onresult?.({ results: [Object.assign([alternative], { isFinal })] });
      }
      start() {
        if (config.mode === "error") {
          setTimeout(() => {
            this.onerror?.({ error: config.error });
            this.finish();
          }, 50);
          return;
        }
        if (config.mode !== "speak") return;
        // Parcial primeiro (aparece ao vivo), a frase completa depois, e fim no silêncio.
        setTimeout(() => this.result(config.interim, false), 100);
        setTimeout(() => {
          this.result(config.final, true);
          this.finish();
        }, 1_500);
      }
      stop() {}
      abort() {
        this.onerror?.({ error: "aborted" });
        this.finish();
      }
    }
    const value = config.mode === "unsupported" ? undefined : FakeRecognition;
    for (const name of ["SpeechRecognition", "webkitSpeechRecognition"]) {
      Object.defineProperty(window, name, { value, configurable: true, writable: true });
    }
  }, speech);
}

/** O botão visível (barra lateral no computador, barra inferior no celular). */
const voiceButton = (page: Page) =>
  page
    .getByRole("button", { name: "Lançar por voz", exact: true })
    .filter({ visible: true })
    .first();

async function deleteByMarker(marker: string) {
  const a = await userClient("a");
  await a.from("transactions").delete().ilike("description", `%${marker}%`);
}

test("falar, ver o formulário preenchido, salvar e conferir no painel", async ({ page }) => {
  const marker = uniqueToken("voz");
  const phrase = `acabei de gastar 35,90 reais no mercado ${marker}`;
  await fakeSpeech(page, { mode: "speak", interim: "acabei de gastar", final: phrase });

  try {
    await page.goto("/painel");
    const trigger = voiceButton(page);
    await trigger.click();

    // Ouvindo: botão pressionado e a transcrição aparecendo ao vivo.
    const panel = page.getByRole("dialog", { name: "Lançar por voz" });
    await expect(trigger).toHaveAttribute("aria-pressed", "true");
    await expect(panel).toContainText("acabei de gastar");
    await expect(panel).toContainText("O áudio é processado pelo serviço de voz do seu navegador.");

    // Interpretado: abre o lançamento preenchido, sem salvar nada ainda.
    await expect(page).toHaveURL(/\/movimentacoes\/nova$/, { timeout: 20_000 });
    const said = page.getByRole("region", { name: "Lançamento por voz" });
    await expect(said).toContainText("Você disse:");
    await expect(said).toContainText(marker);

    const form = page.getByRole("form", { name: "Lançar movimentação" });
    await expect(form.getByRole("radio", { name: "Despesa" })).toBeChecked();
    await expect(form.getByLabel("Valor")).toHaveValue("35,90");
    await expect(form.getByRole("radio", { name: "Alimentação" })).toBeChecked();
    // "mercado" virou Alimentação por sinônimo: a tela pede conferência.
    await expect(form.getByText("Categoria sugerida: confira.")).toBeVisible();
    await expect(form.getByLabel("Descrição")).toHaveValue(new RegExp(marker));

    await form.getByRole("button", { name: "Salvar despesa" }).click();
    await expect(form.getByText(/Despesa de R\$\s35,90 em Alimentação lançada\./)).toBeVisible();
    await expect(said).toHaveCount(0);

    await page.goto("/painel");
    await expect(page.getByRole("link", { name: new RegExp(marker) })).toContainText("35,90");
  } finally {
    await deleteByMarker(marker);
  }
});

test("sem reconhecimento de voz, escrever a frase segue o mesmo fluxo", async ({ page }) => {
  const marker = uniqueToken("texto");
  await fakeSpeech(page, { mode: "unsupported" });

  await page.goto("/movimentacoes/nova");
  await voiceButton(page).click();
  const panel = page.getByRole("dialog", { name: "Lançar por voz" });
  const input = panel.getByLabel("Escreva como falaria: gastei 35 no mercado");
  await expect(input).toBeFocused();
  await input.fill(`recebi mil e duzentos de salário ${marker}`);
  await input.press("Enter");

  const form = page.getByRole("form", { name: "Lançar movimentação" });
  await expect(page.getByRole("region", { name: "Lançamento por voz" })).toContainText(marker);
  await expect(form.getByRole("radio", { name: "Receita" })).toBeChecked();
  await expect(form.getByLabel("Valor")).toHaveValue("1200,00");
  await expect(form.getByRole("radio", { name: "Salário" })).toBeChecked();

  // Sem valor na frase: o campo fica vazio e destacado.
  await voiceButton(page).click();
  await panel
    .getByLabel("Escreva como falaria: gastei 35 no mercado")
    .fill(`comprei remédio ${marker}`);
  await panel.getByRole("button", { name: "Interpretar" }).click();
  await expect(form.getByLabel("Valor")).toHaveValue("");
  await expect(form.getByText("Não entendi o valor. Preencha.")).toBeVisible();
  await expect(form.getByRole("radio", { name: "Saúde" })).toBeChecked();

  // Nada foi salvo: só "Salvar" grava.
  const a = await userClient("a");
  const { count } = await a
    .from("transactions")
    .select("id", { count: "exact", head: true })
    .ilike("description", `%${marker}%`);
  expect(count).toBe(0);
});

test("microfone negado: mensagem clara e opção de escrever", async ({ page }) => {
  await fakeSpeech(page, { mode: "error", error: "not-allowed" });
  await page.goto("/movimentacoes/nova");
  await voiceButton(page).click();

  const panel = page.getByRole("dialog", { name: "Lançar por voz" });
  await expect(panel.getByRole("alert")).toContainText("não tem permissão para usar o microfone");
  await panel.getByRole("button", { name: "Escrever" }).click();
  await expect(panel.getByLabel("Escreva como falaria: gastei 35 no mercado")).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(voiceButton(page)).toBeFocused();
});

test("painel de voz e formulário destacado sem violações de acessibilidade, nos dois temas", async ({
  page,
}) => {
  const marker = uniqueToken("a11y");
  await fakeSpeech(page, { mode: "unsupported" });
  const errors = collectPageErrors(page);

  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto("/movimentacoes/nova");
    await voiceButton(page).click();
    const panel = page.getByRole("dialog", { name: "Lançar por voz" });
    await expect(panel).toBeVisible();
    await expectNoA11yViolations(page, `painel de voz (${colorScheme})`);

    // Frase sem valor e com tipo suposto: campos vazios e sugeridos ficam destacados.
    await panel.getByLabel("Escreva como falaria: gastei 35 no mercado").fill(`farmácia ${marker}`);
    await panel.getByRole("button", { name: "Interpretar" }).click();
    await expect(page.getByText("Não entendi o valor. Preencha.")).toBeVisible();
    await expect(page.getByText("Tipo suposto: confira se é despesa ou receita.")).toBeVisible();
    await expectNoA11yViolations(page, `lançamento preenchido pela voz (${colorScheme})`);
  }
  expect(errors).toEqual([]);
});

// Interpretação de uma frase falada ("acabei de gastar 35 reais no mercado") em um rascunho de
// lançamento. Função pura: a frase, as categorias do usuário e "hoje" entram por parâmetro. O
// resultado só preenche o formulário; quem salva é a pessoa, tocando em "Salvar".
//
// Regras (CLAUDE.md, "Lançamento por voz"):
// - Valor: "35", "35,90", "35.90", "R$ 1.200", "35 reais e 90 centavos", "trinta e cinco",
//   "mil e duzentos", "5 mil". Com mais de um número, vale o que tem moeda ("reais", "R$"); sem
//   moeda e com vários números, fica vazio (ambíguo). A conversão final passa por parseMoney.
// - Tipo: o primeiro verbo de despesa ou receita que aparecer; sem verbo, despesa (ou receita, se
//   a única categoria reconhecida for de receita).
// - Data: hoje, ontem, anteontem, "dia 12" (mês atual; o anterior se o dia ainda não chegou),
//   "12/11". Padrão: hoje.
// - Categoria: nome de uma categoria do próprio usuário (sem acento, minúsculas) ou um sinônimo
//   conhecido (mercado → Alimentação). Sem correspondência, fica vazia.
import { addDays, daysInMonth, isoDate, parseIsoDate, type IsoDate } from "@/shared/lib/dates";
import { add, multiply, parseMoney, toCents, type Cents } from "@/shared/lib/money";

import type { TransactionKind } from "./monthly-summary";
import { DESCRIPTION_MAX_LENGTH, MAX_TRANSACTION_AMOUNT } from "./transaction";

/** O que a interpretação precisa saber de uma categoria. */
export type SpokenCategory = {
  id: string;
  kind: TransactionKind;
  name: string;
  archived?: boolean;
};

/** Campos do formulário que a fala não preencheu. */
export type SpokenMissingField = "amount" | "categoryId";
/** Campos preenchidos por suposição (sem palavra explícita na frase): a tela pede conferência. */
export type SpokenAssumedField = "kind" | "categoryId" | "occurredOn" | "amount";

export type SpokenEntry = {
  kind: TransactionKind;
  amountCents: Cents | null;
  categoryId: string | null;
  occurredOn: IsoDate;
  /** A frase limpa (até 120 caracteres), usada como descrição. */
  description: string;
  missing: SpokenMissingField[];
  assumed: SpokenAssumedField[];
};

// ---------------------------------------------------------------------------------------------
// Texto
// ---------------------------------------------------------------------------------------------

/** Minúsculas e sem acento: "Alimentação" → "alimentacao". */
export function normalizeSpoken(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Posição da primeira ocorrência de `phrase` como palavra(s) inteira(s), ou -1. */
function wordIndex(text: string, pattern: string): number {
  const match = new RegExp(`(?<![a-z0-9])(?:${pattern})(?![a-z0-9])`).exec(text);
  return match ? match.index : -1;
}

/** Troca um trecho por espaços (mantém as posições do resto do texto). */
function blank(text: string, start: number, length: number): string {
  return text.slice(0, start) + " ".repeat(length) + text.slice(start + length);
}

// ---------------------------------------------------------------------------------------------
// Números por extenso
// ---------------------------------------------------------------------------------------------

const NUMBER_WORDS: Readonly<Record<string, number>> = {
  zero: 0,
  um: 1,
  uma: 1,
  dois: 2,
  duas: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
  oito: 8,
  nove: 9,
  dez: 10,
  onze: 11,
  doze: 12,
  treze: 13,
  catorze: 14,
  quatorze: 14,
  quinze: 15,
  dezesseis: 16,
  dezasseis: 16,
  dezessete: 17,
  dezassete: 17,
  dezoito: 18,
  dezenove: 19,
  dezanove: 19,
  vinte: 20,
  trinta: 30,
  quarenta: 40,
  cinquenta: 50,
  cincoenta: 50,
  sessenta: 60,
  setenta: 70,
  oitenta: 80,
  noventa: 90,
  cem: 100,
  cento: 100,
  duzentos: 200,
  duzentas: 200,
  trezentos: 300,
  trezentas: 300,
  quatrocentos: 400,
  quatrocentas: 400,
  quinhentos: 500,
  quinhentas: 500,
  seiscentos: 600,
  seiscentas: 600,
  setecentos: 700,
  setecentas: 700,
  oitocentos: 800,
  oitocentas: 800,
  novecentos: 900,
  novecentas: 900,
};

const MULTIPLIERS: Readonly<Record<string, number>> = {
  mil: 1_000,
  milhao: 1_000_000,
  milhoes: 1_000_000,
};

const isNumberWord = (word: string | undefined) =>
  word !== undefined && (word in NUMBER_WORDS || word in MULTIPLIERS);

type Token = { text: string; start: number; end: number };

/**
 * Lê números por extenso a partir de `tokens[i]` ("mil e duzentos", "trinta e cinco"). O "e"
 * só entra se for seguido de outro número. Devolve o inteiro e onde a leitura parou.
 */
function readNumberWords(
  tokens: readonly Token[],
  i: number,
): { value: number; end: number } | null {
  if (!isNumberWord(tokens[i]?.text)) return null;
  let total = 0;
  let current = 0;
  let j = i;
  while (j < tokens.length) {
    const word = tokens[j]?.text ?? "";
    if (word in NUMBER_WORDS) {
      current += NUMBER_WORDS[word] ?? 0;
    } else if (word in MULTIPLIERS) {
      total += (current || 1) * (MULTIPLIERS[word] ?? 1);
      current = 0;
    } else if (word === "e" && isNumberWord(tokens[j + 1]?.text)) {
      // conector: "trinta e cinco"
    } else {
      break;
    }
    j++;
  }
  return { value: total + current, end: j };
}

// ---------------------------------------------------------------------------------------------
// Valor
// ---------------------------------------------------------------------------------------------

const CURRENCY_WORDS = new Set(["reais", "real", "conto", "contos", "pila", "pilas"]);
const CENT_WORDS = new Set(["centavos", "centavo"]);
const PRICE_WORDS = new Set(["por", "custou", "custando", "deu", "foi", "foram", "valor"]);

/** "35" / "35,90" / "35.90" / "1.200" / "1.234,56" → centavos (via parseMoney). */
function digitsToCents(text: string): Cents | null {
  if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(text) || /^\d+(?:,\d{1,2})?$/.test(text)) {
    return parseMoney(text);
  }
  if (/^\d+\.\d{1,2}$/.test(text)) return parseMoney(text.replace(".", ","));
  return null;
}

const integerToCents = (value: number) => parseMoney(String(value));

type NumberRead = { cents: Cents; integer: number | null; end: number; articleOnly: boolean };

/** Um número (algarismos ou por extenso) em `tokens[i]`, com "mil"/"milhões" depois. */
function readNumber(tokens: readonly Token[], i: number): NumberRead | null {
  const token = tokens[i];
  if (!token) return null;

  if (/^\d/.test(token.text)) {
    const base = digitsToCents(token.text);
    if (base === null) return null;
    let cents = base;
    let integer = /^\d+$/.test(token.text) ? Number(token.text) : null;
    let end = i + 1;
    const multiplier = MULTIPLIERS[tokens[end]?.text ?? ""];
    if (multiplier) {
      cents = multiply(cents, multiplier);
      integer = integer === null ? null : integer * multiplier;
      end++;
      // "2 mil e 500" / "2 mil e quinhentos"
      if (tokens[end]?.text === "e") {
        const rest = readNumber(tokens, end + 1);
        if (rest && rest.integer !== null && rest.integer < multiplier) {
          cents = add(cents, rest.cents);
          integer = integer === null ? null : integer + rest.integer;
          end = rest.end;
        }
      }
    }
    return { cents, integer, end, articleOnly: false };
  }

  const words = readNumberWords(tokens, i);
  if (!words) return null;
  const cents = integerToCents(words.value);
  if (cents === null) return null;
  const spoken = tokens.slice(i, words.end).map((t) => t.text);
  const articleOnly = spoken.length === 1 && (spoken[0] === "um" || spoken[0] === "uma");
  return { cents, integer: words.value, end: words.end, articleOnly };
}

type AmountCandidate = { cents: Cents; marked: boolean; priced: boolean };

/** Todos os valores possíveis na frase, na ordem em que aparecem. */
function amountCandidates(tokens: readonly Token[]): AmountCandidate[] {
  const found: AmountCandidate[] = [];
  let i = 0;
  while (i < tokens.length) {
    const read = readNumber(tokens, i);
    if (!read) {
      i++;
      continue;
    }
    const before = tokens[i - 1]?.text ?? "";
    let { cents } = read;
    let marked =
      before === "r$" || Boolean(tokens.slice(i, read.end).some((t) => t.text in MULTIPLIERS));
    let end = read.end;

    if (CENT_WORDS.has(tokens[end]?.text ?? "")) {
      // "50 centavos": só centavos.
      if (read.integer === null || read.integer > 99) {
        i = end + 1;
        continue;
      }
      found.push({ cents: toCents(read.integer), marked: true, priced: false });
      i = end + 1;
      continue;
    }
    if (CURRENCY_WORDS.has(tokens[end]?.text ?? "")) {
      marked = true;
      end++;
      // "35 reais e 90 centavos"
      if (tokens[end]?.text === "e") {
        const fraction = readNumber(tokens, end + 1);
        if (
          fraction &&
          fraction.integer !== null &&
          fraction.integer <= 99 &&
          CENT_WORDS.has(tokens[fraction.end]?.text ?? "")
        ) {
          cents = add(cents, toCents(fraction.integer));
          end = fraction.end + 1;
        }
      }
    }
    if (!read.articleOnly || marked) {
      found.push({ cents, marked, priced: PRICE_WORDS.has(before) });
    }
    i = end;
  }
  return found;
}

function pickAmount(candidates: readonly AmountCandidate[]): Cents | null {
  const chosen =
    candidates.find((c) => c.marked) ??
    (candidates.length === 1 ? candidates[0] : undefined) ??
    candidates.find((c) => c.priced);
  if (!chosen || chosen.cents <= 0 || chosen.cents > MAX_TRANSACTION_AMOUNT) return null;
  return chosen.cents;
}

/**
 * Divide o texto normalizado em palavras e números. Algarismos grudados em letras ("15h",
 * "abc12") não são valores e viram uma palavra qualquer.
 */
function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(/r\$|\d[\d.,]*\d|\d|[a-z]+/g)) {
    const start = match.index;
    const end = start + match[0].length;
    let word = match[0];
    if (/^\d/.test(word)) {
      const glued = /[a-z_%-]/.test(text[start - 1] ?? "") || /[a-z_%-]/.test(text[end] ?? "");
      if (glued) word = "#";
    }
    tokens.push({ text: word, start, end });
  }
  return tokens;
}

// ---------------------------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------------------------

type DateMatch = { date: IsoDate | null; index: number; length: number };

/** Dia N no mês atual; se o dia ainda não chegou, no mês anterior. `null` se não existir. */
function dayOfMonth(day: number, today: IsoDate): IsoDate | null {
  const now = parseIsoDate(today);
  let { year, month } = now;
  if (day > now.day) {
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }
  if (!Number.isInteger(day) || day < 1 || day > daysInMonth(year, month)) return null;
  return isoDate(year, month, day);
}

/** "12/11" ou "12/11/2026": sem ano, o mais recente que não está no futuro. */
function explicitDate(day: number, month: number, yearText: string | undefined, today: IsoDate) {
  const now = parseIsoDate(today);
  if (month < 1 || month > 12) return null;
  let year = yearText ? Number(yearText.length === 2 ? `20${yearText}` : yearText) : now.year;
  if (!yearText && (month > now.month || (month === now.month && day > now.day))) year -= 1;
  if (year < 2000 || year > 2099 || day < 1 || day > daysInMonth(year, month)) return null;
  return isoDate(year, month, day);
}

function findDates(text: string, today: IsoDate): DateMatch[] {
  const found: DateMatch[] = [];
  const push = (match: RegExpExecArray | null, date: IsoDate | null) => {
    if (match) found.push({ date, index: match.index, length: match[0].length });
  };

  for (const match of text.matchAll(
    /(?<![\d/])(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?![\d/])/g,
  )) {
    push(match, explicitDate(Number(match[1]), Number(match[2]), match[3], today));
  }
  for (const match of text.matchAll(
    /(?<![a-z])(?:(?:no|em) )?dia (\d{1,2}|[a-z]+(?: e [a-z]+)?)(?![a-z0-9])/g,
  )) {
    const spoken = match[1] ?? "";
    let day: number | null = null;
    if (/^\d+$/.test(spoken)) day = Number(spoken);
    else if (spoken === "primeiro") day = 1;
    else {
      const words = spoken.split(" ").map((w, k) => ({ text: w, start: k, end: k }));
      const read = readNumberWords(words, 0);
      if (read && read.end === words.length) day = read.value;
    }
    if (day !== null) push(match, dayOfMonth(day, today));
  }
  push(/(?<![a-z])(?:anteontem|antes de ontem)(?![a-z])/.exec(text), addDays(today, -2));
  push(/(?<![a-z])ontem(?![a-z])/.exec(text), addDays(today, -1));
  push(/(?<![a-z])hoje(?![a-z])/.exec(text), today);
  return found.sort((a, b) => a.index - b.index);
}

// ---------------------------------------------------------------------------------------------
// Tipo
// ---------------------------------------------------------------------------------------------

const EXPENSE_VERBS =
  "gastei|gastar|gastou|gastamos|paguei|pagar|pagou|pagamos|comprei|comprar|comprou|compramos|saiu|sairam|torrei|torrar|despesa";
const INCOME_VERBS =
  "recebi|receber|recebeu|recebemos|recebido|ganhei|ganhar|ganhou|ganhamos|caiu|cairam|entrou|entraram|receita";

function kindFromVerb(text: string): TransactionKind | null {
  const expense = wordIndex(text, EXPENSE_VERBS);
  const income = wordIndex(text, INCOME_VERBS);
  if (expense < 0 && income < 0) return null;
  if (income < 0) return "expense";
  if (expense < 0) return "income";
  return expense < income ? "expense" : "income";
}

// ---------------------------------------------------------------------------------------------
// Categoria
// ---------------------------------------------------------------------------------------------

type Concept = {
  kind: TransactionKind;
  /** Palavras que aparecem na fala (normalizadas). */
  keywords: readonly string[];
  /** Nomes de categoria que atendem o conceito, em ordem de preferência (normalizados). */
  targets: readonly string[];
};

/** Sinônimos: o que a pessoa fala → as categorias que costumam representar aquilo. */
export const SPOKEN_CONCEPTS: readonly Concept[] = [
  {
    kind: "expense",
    keywords: ["mercado", "supermercado", "feira", "hortifruti", "sacolao", "acougue", "atacadao"],
    targets: ["mercado", "supermercado", "feira", "alimentacao", "comida"],
  },
  {
    kind: "expense",
    keywords: [
      "restaurante",
      "almoco",
      "jantar",
      "lanche",
      "lanchonete",
      "ifood",
      "delivery",
      "pizza",
      "padaria",
      "cafe",
      "cafes",
    ],
    targets: ["restaurante", "restaurantes", "alimentacao", "comida", "refeicao"],
  },
  {
    kind: "expense",
    keywords: [
      "uber",
      "taxi",
      "gasolina",
      "combustivel",
      "etanol",
      "onibus",
      "metro",
      "trem",
      "estacionamento",
      "pedagio",
      "passagem",
    ],
    targets: ["transporte", "combustivel", "gasolina", "carro", "uber"],
  },
  {
    kind: "expense",
    keywords: [
      "farmacia",
      "remedio",
      "remedios",
      "medico",
      "consulta",
      "dentista",
      "exame",
      "exames",
    ],
    targets: ["saude", "farmacia", "remedios"],
  },
  {
    kind: "expense",
    keywords: ["luz", "energia", "agua", "internet", "gas", "telefone"],
    targets: ["contas", "contas da casa", "contas de casa", "luz", "internet", "moradia", "casa"],
  },
  {
    kind: "expense",
    keywords: ["aluguel", "condominio", "iptu"],
    targets: ["aluguel", "moradia", "casa"],
  },
  {
    kind: "expense",
    keywords: ["netflix", "spotify", "streaming", "assinatura"],
    targets: ["assinaturas", "assinatura", "streaming"],
  },
  {
    kind: "expense",
    keywords: ["curso", "escola", "faculdade", "livro", "livros"],
    targets: ["educacao", "estudos", "cursos"],
  },
  {
    kind: "expense",
    keywords: ["cinema", "show", "bar", "balada", "passeio"],
    targets: ["lazer", "diversao"],
  },
  {
    kind: "expense",
    keywords: ["roupa", "roupas", "sapato", "tenis", "shopping", "loja"],
    targets: ["compras", "roupas"],
  },
  {
    kind: "income",
    keywords: ["salario", "holerite", "contracheque"],
    targets: ["salario"],
  },
  {
    kind: "income",
    keywords: ["freela", "freelas", "freelance", "freelancer", "bico"],
    targets: ["freela", "freelas", "renda extra", "servicos", "extra"],
  },
  {
    kind: "income",
    keywords: ["pix recebido", "recebi um pix", "recebi pix", "caiu um pix", "caiu pix"],
    targets: ["pix", "outros"],
  },
];

/** Nomes genéricos que não identificam nada quando ditos ("outro café"). */
const GENERIC_NAMES = new Set(["outros", "outras", "geral", "diversos"]);

type CategoryMatch = { category: SpokenCategory; index: number; byName: boolean; length: number };

function categoryMatches(text: string, categories: readonly SpokenCategory[]): CategoryMatch[] {
  const active = categories.filter((c) => !c.archived);
  const matches: CategoryMatch[] = [];

  for (const category of active) {
    const name = normalizeSpoken(category.name).trim().replace(/\s+/g, " ");
    if (!name || GENERIC_NAMES.has(name)) continue;
    const base = escapeRegExp(name.replace(/s$/, ""));
    const index = wordIndex(text, `${base}(?:s|es)?`);
    if (index >= 0) matches.push({ category, index, byName: true, length: name.length });
  }

  for (const concept of SPOKEN_CONCEPTS) {
    const index = wordIndex(text, concept.keywords.map(escapeRegExp).join("|"));
    if (index < 0) continue;
    const target = concept.targets
      .map((t) =>
        active.find((c) => c.kind === concept.kind && normalizeSpoken(c.name).trim() === t),
      )
      .find(Boolean);
    if (target) matches.push({ category: target, index, byName: false, length: 0 });
  }

  // Nome do próprio usuário antes de sinônimo; depois, o que foi dito primeiro.
  return matches.sort(
    (a, b) => Number(b.byName) - Number(a.byName) || a.index - b.index || b.length - a.length,
  );
}

// ---------------------------------------------------------------------------------------------
// Descrição
// ---------------------------------------------------------------------------------------------

export function spokenDescription(phrase: string): string {
  let text = phrase
    .replace(/\p{Cc}/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.!?…]+$/u, "")
    .trim();
  if (text.length > DESCRIPTION_MAX_LENGTH) {
    const cut = text.slice(0, DESCRIPTION_MAX_LENGTH + 1);
    const space = cut.lastIndexOf(" ");
    text = (space > 0 ? cut.slice(0, space) : cut.slice(0, DESCRIPTION_MAX_LENGTH)).trim();
  }
  return text.charAt(0).toLocaleUpperCase("pt-BR") + text.slice(1);
}

// ---------------------------------------------------------------------------------------------
// Entrada
// ---------------------------------------------------------------------------------------------

export function parseSpokenEntry(
  phrase: string,
  categories: readonly SpokenCategory[],
  today: IsoDate,
): SpokenEntry {
  let text = normalizeSpoken(phrase);
  const missing: SpokenMissingField[] = [];
  const assumed: SpokenAssumedField[] = [];

  // Data primeiro: "dia 12" não pode virar valor.
  const dates = findDates(text, today);
  for (const date of dates) text = blank(text, date.index, date.length);
  const firstDate = dates[0];
  const occurredOn = firstDate?.date ?? today;
  if (!firstDate?.date) assumed.push("occurredOn");

  const amountCents = pickAmount(amountCandidates(tokenize(text)));
  if (amountCents === null) missing.push("amount");

  const verbKind = kindFromVerb(text);
  const matches = categoryMatches(text, categories);
  const sameKind = (kind: TransactionKind) => matches.find((m) => m.category.kind === kind);
  let kind: TransactionKind;
  let match: CategoryMatch | undefined;
  if (verbKind) {
    kind = verbKind;
    match = sameKind(kind);
  } else {
    // Sem verbo: despesa, a não ser que só uma categoria de receita tenha sido reconhecida.
    match = sameKind("expense") ?? sameKind("income");
    kind = match?.category.kind ?? "expense";
    assumed.push("kind");
  }

  if (!match) missing.push("categoryId");
  else if (!match.byName) assumed.push("categoryId");

  return {
    kind,
    amountCents,
    categoryId: match?.category.id ?? null,
    occurredOn,
    description: spokenDescription(phrase),
    missing,
    assumed,
  };
}

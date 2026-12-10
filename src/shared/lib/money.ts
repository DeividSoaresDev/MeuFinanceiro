/**
 * Aritmética monetária do MeuFinanceiro.
 *
 * Regra do projeto: valores monetários são SEMPRE inteiros em centavos. Nenhuma função daqui
 * aceita ou produz frações de centavo, e nenhuma usa ponto flutuante para representar reais.
 * Toda operação valida o resultado com `Number.isSafeInteger`, de modo que um estouro de
 * precisão vira erro explícito em vez de um valor silenciosamente errado.
 */

declare const centsBrand: unique symbol;

/** Quantia em centavos (inteiro seguro). Use `toCents` para obter um valor deste tipo. */
export type Cents = number & { readonly [centsBrand]: true };

/** Maior quantia representável com exatidão: R$ 90.071.992.547.409,91. */
export const MAX_CENTS = Number.MAX_SAFE_INTEGER as Cents;
export const ZERO_CENTS = 0 as Cents;

export function isCents(value: unknown): value is Cents {
  return typeof value === "number" && Number.isSafeInteger(value);
}

/**
 * Converte um número inteiro em `Cents`, rejeitando frações, NaN, Infinity e valores fora da
 * faixa segura. `-0` é normalizado para `0`.
 */
export function toCents(value: number): Cents {
  if (!isCents(value)) {
    throw new RangeError("Valor monetário inválido: esperado um inteiro em centavos.");
  }
  return (value === 0 ? 0 : value) as Cents;
}

export function add(a: Cents, b: Cents): Cents {
  return toCents(a + b);
}

export function subtract(a: Cents, b: Cents): Cents {
  return toCents(a - b);
}

export function negate(a: Cents): Cents {
  return toCents(-a);
}

export function sum(values: readonly Cents[]): Cents {
  let total = ZERO_CENTS;
  for (const value of values) total = add(total, value);
  return total;
}

/** Multiplica por um fator inteiro (ex.: quantidade). Fatores fracionários são rejeitados. */
export function multiply(a: Cents, factor: number): Cents {
  if (!Number.isSafeInteger(factor)) {
    throw new RangeError("O fator de multiplicação deve ser inteiro.");
  }
  return toCents(a * factor);
}

/**
 * Divide `total` em `count` parcelas de centavos inteiros cuja soma é exatamente `total`.
 *
 * O resto da divisão é distribuído um centavo por vez a partir da PRIMEIRA parcela:
 * R$ 100,00 em 3 → 33,34 + 33,33 + 33,33. Assim, a diferença entre parcelas é no máximo
 * 1 centavo e a ordem é estável (as maiores vêm primeiro).
 *
 * O cálculo usa apenas `%` e divisão de um múltiplo exato, operações exatas para inteiros
 * seguros — não há arredondamento de ponto flutuante envolvido.
 */
export function splitInstallments(total: Cents, count: number): Cents[] {
  if (!isCents(total) || total <= 0) {
    throw new RangeError("O total a parcelar deve ser um valor positivo em centavos.");
  }
  if (!Number.isSafeInteger(count) || count < 1) {
    throw new RangeError("A quantidade de parcelas deve ser um inteiro maior ou igual a 1.");
  }
  if (count > total) {
    throw new RangeError("Não é possível gerar parcelas menores que 1 centavo.");
  }

  const remainder = total % count;
  const base = (total - remainder) / count;
  const installments: Cents[] = [];
  for (let i = 0; i < count; i++) {
    installments.push(toCents(i < remainder ? base + 1 : base));
  }
  return installments;
}

/**
 * Representação decimal exata, com ponto (ex.: -123456 → "-1234.56"). Construída por
 * manipulação de texto, sem dividir por 100.
 */
export function toDecimalString(value: Cents): string {
  const cents = toCents(value);
  const sign = cents < 0 ? "-" : "";
  const digits = String(Math.abs(cents)).padStart(3, "0");
  return `${sign}${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

const formatters = new Map<string, Intl.NumberFormat>();

function currencyFormatter(currency: string): Intl.NumberFormat {
  let formatter = formatters.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat("pt-BR", { style: "currency", currency });
    formatters.set(currency, formatter);
  }
  return formatter;
}

/**
 * Formata para exibição no padrão brasileiro (ex.: "R$ 1.234,56"). Usar apenas na camada de UI.
 *
 * O valor é entregue ao `Intl.NumberFormat` como texto decimal exato, então não passa por
 * ponto flutuante nem perde precisão em valores grandes. O separador entre "R$" e o número é
 * o espaço não separável (U+00A0), como define o padrão pt-BR do Intl.
 */
export function formatMoney(value: Cents, currency = "BRL"): string {
  const formatter = currencyFormatter(currency);
  return formatter.format(toDecimalString(value) as Intl.StringNumericLiteral);
}

export type MoneyParts = {
  negative: boolean;
  /** Símbolo da moeda, ex.: "R$". */
  currency: string;
  /** Parte inteira com separadores de milhar, ex.: "1.234". */
  integer: string;
  /** Separador decimal do idioma, ex.: ",". */
  decimal: string;
  /** Centavos com 2 dígitos, ex.: "56". */
  fraction: string;
};

/**
 * Decompõe um valor para apresentações tipográficas (ex.: centavos menores que a parte inteira).
 * Mesmo motor de `formatMoney`: texto decimal exato, sem ponto flutuante. O sinal vem à parte,
 * para que a UI escolha o glifo (ex.: o sinal de menos tipográfico "−").
 */
export function formatMoneyParts(value: Cents, currency = "BRL"): MoneyParts {
  const cents = toCents(value);
  const formatter = currencyFormatter(currency);
  const absolute = toDecimalString(toCents(Math.abs(cents))) as Intl.StringNumericLiteral;
  const result: MoneyParts = {
    negative: cents < 0,
    currency: "",
    integer: "",
    decimal: ",",
    fraction: "",
  };
  for (const part of formatter.formatToParts(absolute)) {
    if (part.type === "currency") result.currency = part.value;
    else if (part.type === "integer" || part.type === "group") result.integer += part.value;
    else if (part.type === "decimal") result.decimal = part.value;
    else if (part.type === "fraction") result.fraction = part.value;
  }
  return result;
}

/** A partir deste valor (R$ 1.000,00) a forma compacta abrevia; abaixo, mostra o valor exato. */
const COMPACT_THRESHOLD_CENTS = 100_000;

const compactFormatters = new Map<string, Intl.NumberFormat>();

function compactCurrencyFormatter(currency: string): Intl.NumberFormat {
  let formatter = compactFormatters.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
    });
    compactFormatters.set(currency, formatter);
  }
  return formatter;
}

/**
 * Forma curta para eixos de gráfico e espaços estreitos: "R$ 8,5 mil", "R$ 1,2 mi".
 *
 * Abaixo de R$ 1.000,00 devolve o valor exato (igual a `formatMoney`), para que nenhum valor
 * diferente de zero apareça como "R$ 0". A partir daí, arredonda para 1 casa — é apenas
 * exibição: nunca usar o texto resultante em cálculos. Mesmo motor de `formatMoney`: o valor
 * chega ao `Intl` como texto decimal exato, sem ponto flutuante.
 */
export function formatMoneyCompact(value: Cents, currency = "BRL"): string {
  const cents = toCents(value);
  if (Math.abs(cents) < COMPACT_THRESHOLD_CENTS) return formatMoney(cents, currency);
  const formatter = compactCurrencyFormatter(currency);
  return formatter.format(toDecimalString(cents) as Intl.StringNumericLiteral);
}

// Número no formato pt-BR: milhar opcional com ponto (grupos de 3) e até 2 casas após a vírgula.
const BRL_NUMBER = /^(?<int>\d{1,3}(?:\.\d{3})+|\d+)(?:,(?<frac>\d{1,2}))?$/;
const MAX_CENTS_BIG = BigInt(Number.MAX_SAFE_INTEGER);

/**
 * Lê um valor digitado no padrão brasileiro e devolve centavos, ou `null` se o texto não for
 * um valor válido. Aceita "1.234,56", "1234,5", "R$ 10", "-R$ 1.234,56", "R$ -0,99".
 * Rejeita ambiguidades como "1.234.5", "12,345", "1,234.56" e mais de 2 casas decimais.
 *
 * A conversão usa BigInt sobre os dígitos, sem `parseFloat`.
 */
export function parseMoney(input: string): Cents | null {
  let text = input.replace(/[\s ]/g, "");
  let negative = false;

  if (text.startsWith("-")) {
    negative = true;
    text = text.slice(1);
  }
  if (text.startsWith("R$")) text = text.slice(2);
  if (!negative && text.startsWith("-")) {
    negative = true;
    text = text.slice(1);
  }

  const match = BRL_NUMBER.exec(text);
  if (!match?.groups) return null;

  const intDigits = (match.groups.int ?? "").replaceAll(".", "");
  const fracDigits = (match.groups.frac ?? "").padEnd(2, "0");
  const magnitude = BigInt(intDigits) * 100n + BigInt(fracDigits);
  if (magnitude > MAX_CENTS_BIG) return null;

  const cents = Number(magnitude);
  return toCents(negative ? -cents : cents);
}

/**
 * Percentual inteiro (arredondado para baixo) de `part` em relação a `whole`, ex.: quanto do
 * orçamento ou do limite já foi usado. Usa BigInt: exato mesmo com valores grandes. Pode passar
 * de 100 (estouro) e ser negativo. `whole` deve ser positivo.
 */
export function percentOf(part: Cents, whole: Cents): number {
  const p = toCents(part);
  const w = toCents(whole);
  if (w <= 0) throw new RangeError("A base do percentual deve ser positiva.");
  const scaled = BigInt(p) * 100n;
  const quotient = scaled / BigInt(w);
  // BigInt trunca em direção a zero; para negativos, ajusta para arredondar para baixo.
  const floored = scaled < 0n && scaled % BigInt(w) !== 0n ? quotient - 1n : quotient;
  return Number(floored);
}

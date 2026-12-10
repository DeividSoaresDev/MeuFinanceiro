import { describe, expect, it } from "vitest";

import {
  type Cents,
  MAX_CENTS,
  add,
  formatMoney,
  formatMoneyCompact,
  formatMoneyParts,
  percentOf,
  isCents,
  multiply,
  negate,
  parseMoney,
  splitInstallments,
  subtract,
  sum,
  toCents,
  toDecimalString,
} from "./money";

const c = toCents;
const NBSP = " ";

describe("toCents", () => {
  it("aceita inteiros, inclusive negativos e os limites seguros", () => {
    expect(c(0)).toBe(0);
    expect(c(-150)).toBe(-150);
    expect(c(Number.MAX_SAFE_INTEGER)).toBe(Number.MAX_SAFE_INTEGER);
    expect(c(Number.MIN_SAFE_INTEGER)).toBe(Number.MIN_SAFE_INTEGER);
  });

  it("normaliza -0 para 0", () => {
    expect(Object.is(c(-0), 0)).toBe(true);
  });

  it.each([
    ["fração", 10.5],
    ["resultado clássico de float", 0.1 + 0.2],
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["-Infinity", Number.NEGATIVE_INFINITY],
    ["acima do inteiro seguro", Number.MAX_SAFE_INTEGER + 1],
    ["abaixo do inteiro seguro", Number.MIN_SAFE_INTEGER - 1],
  ])("rejeita %s", (_label, value) => {
    expect(() => c(value)).toThrow(RangeError);
  });

  it("isCents reconhece apenas inteiros seguros", () => {
    expect(isCents(100)).toBe(true);
    expect(isCents(1.5)).toBe(false);
    expect(isCents("100")).toBe(false);
    expect(isCents(10n)).toBe(false);
  });

  it("o tipo Cents não aceita números soltos (verificado pelo typecheck)", () => {
    // @ts-expect-error — um number comum não é Cents; é preciso passar por toCents.
    const unchecked: Cents = 0.3;
    expect(unchecked).toBe(0.3);
  });
});

describe("aritmética", () => {
  it("soma sem o erro clássico de ponto flutuante (0,10 + 0,20 = 0,30)", () => {
    expect(add(c(10), c(20))).toBe(30);
    expect(sum([c(10), c(20)])).toBe(30);
  });

  it("subtrai, nega e multiplica por inteiros", () => {
    expect(subtract(c(1000), c(1001))).toBe(-1);
    expect(negate(c(250))).toBe(-250);
    expect(Object.is(negate(c(0)), 0)).toBe(true);
    expect(multiply(c(1999), 3)).toBe(5997);
    expect(multiply(c(1999), 0)).toBe(0);
  });

  it("sum de lista vazia é zero", () => {
    expect(sum([])).toBe(0);
  });

  it("acumula muitos valores pequenos sem desvio (10.000 × R$ 0,01 = R$ 100,00)", () => {
    expect(sum(Array.from({ length: 10_000 }, () => c(1)))).toBe(10_000);
  });

  it("rejeita fator fracionário na multiplicação", () => {
    expect(() => multiply(c(100), 1.5)).toThrow(RangeError);
  });

  it("lança erro em vez de perder precisão quando o resultado estoura a faixa segura", () => {
    expect(() => add(MAX_CENTS, c(1))).toThrow(RangeError);
    expect(() => subtract(c(Number.MIN_SAFE_INTEGER), c(1))).toThrow(RangeError);
    expect(() => multiply(MAX_CENTS, 2)).toThrow(RangeError);
    expect(() => sum([MAX_CENTS, c(1)])).toThrow(RangeError);
  });
});

describe("splitInstallments", () => {
  it("distribui o resto a partir da primeira parcela (R$ 100,00 em 3)", () => {
    expect(splitInstallments(c(10_000), 3)).toEqual([3334, 3333, 3333]);
  });

  it.each([
    [c(10_000), 1, [10_000]],
    [c(10_000), 4, [2500, 2500, 2500, 2500]],
    [c(1), 1, [1]],
    [c(5), 5, [1, 1, 1, 1, 1]],
    [c(11), 10, [2, 1, 1, 1, 1, 1, 1, 1, 1, 1]],
    [c(19), 10, [2, 2, 2, 2, 2, 2, 2, 2, 2, 1]],
    [c(99_999), 12, [8334, 8334, 8334, 8333, 8333, 8333, 8333, 8333, 8333, 8333, 8333, 8333]],
  ])("divide %i centavos em %i parcelas", (total, count, expected) => {
    expect(splitInstallments(total, count)).toEqual(expected);
  });

  it("preserva o total exato no maior valor seguro", () => {
    for (const count of [2, 3, 7, 12, 97]) {
      const parts = splitInstallments(MAX_CENTS, count);
      expect(parts).toHaveLength(count);
      expect(sum(parts)).toBe(MAX_CENTS);
      expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(1);
    }
  });

  it("varredura: para todo total de 1 a 2.000 centavos e até 48 parcelas, a soma bate, a diferença máxima é 1 centavo e as maiores vêm primeiro", () => {
    let checked = 0;
    for (let total = 1; total <= 2000; total++) {
      for (let count = 1; count <= Math.min(48, total); count++) {
        const parts = splitInstallments(c(total), count);
        const first = parts[0] ?? 0;
        const last = parts[parts.length - 1] ?? 0;

        if (sum(parts) !== total) throw new Error(`soma errada: ${total}/${count}`);
        if (parts.length !== count) throw new Error(`quantidade errada: ${total}/${count}`);
        if (first - last > 1) throw new Error(`diferença > 1: ${total}/${count}`);
        for (let i = 1; i < parts.length; i++) {
          const prev = parts[i - 1] ?? 0;
          const curr = parts[i] ?? 0;
          if (curr > prev) throw new Error(`ordem errada: ${total}/${count}`);
          if (curr < 1) throw new Error(`parcela < 1 centavo: ${total}/${count}`);
        }
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(90_000);
  });

  it("varredura com totais grandes (valores de imóvel/financiamento)", () => {
    const totals = [1_000_000_00, 123_456_789_01, 999_999_999_99, 4_503_599_627_370_49];
    for (const total of totals) {
      for (const count of [1, 2, 3, 6, 10, 12, 18, 24, 36, 48, 60, 99]) {
        const parts = splitInstallments(c(total), count);
        expect(sum(parts)).toBe(total);
        expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(1);
      }
    }
  });

  it.each([
    ["total zero", 0, 1],
    ["total negativo", -100, 2],
    ["zero parcelas", 100, 0],
    ["parcelas negativas", 100, -1],
    ["parcelas fracionárias", 100, 2.5],
    ["parcelas NaN", 100, Number.NaN],
    ["mais parcelas que centavos", 2, 3],
  ])("rejeita %s", (_label, total, count) => {
    expect(() => splitInstallments(total as Cents, count)).toThrow(RangeError);
  });

  it("rejeita total fracionário mesmo se forçado pelo tipo", () => {
    expect(() => splitInstallments(100.5 as Cents, 2)).toThrow(RangeError);
  });
});

describe("toDecimalString", () => {
  it.each([
    [0, "0.00"],
    [1, "0.01"],
    [10, "0.10"],
    [100, "1.00"],
    [123_456, "1234.56"],
    [-1, "-0.01"],
    [-123_456, "-1234.56"],
    [Number.MAX_SAFE_INTEGER, "90071992547409.91"],
  ])("%i → %s", (value, expected) => {
    expect(toDecimalString(c(value))).toBe(expected);
  });
});

describe("formatMoney", () => {
  it.each([
    [0, `R$${NBSP}0,00`],
    [1, `R$${NBSP}0,01`],
    [123_456, `R$${NBSP}1.234,56`],
    [100_000_000, `R$${NBSP}1.000.000,00`],
    [-123_456, `-R$${NBSP}1.234,56`],
    [-1, `-R$${NBSP}0,01`],
  ])("%i → %s", (value, expected) => {
    expect(formatMoney(c(value))).toBe(expected);
  });

  it("formata o maior valor seguro sem perder centavos", () => {
    expect(formatMoney(MAX_CENTS)).toBe(`R$${NBSP}90.071.992.547.409,91`);
  });

  it("aceita outro código de moeda (preparação para multimoeda)", () => {
    expect(formatMoney(c(123_456), "USD")).toBe(`US$${NBSP}1.234,56`);
  });
});

describe("formatMoneyParts", () => {
  it.each([
    [123_456, false, "1.234", "56"],
    [-123_456, true, "1.234", "56"],
    [0, false, "0", "00"],
    [-1, true, "0", "01"],
    [100_000_000, false, "1.000.000", "00"],
    [Number.MAX_SAFE_INTEGER, false, "90.071.992.547.409", "91"],
  ])("%i → negativo=%s, inteiro=%s, centavos=%s", (value, negative, integer, fraction) => {
    expect(formatMoneyParts(c(value))).toEqual({
      negative,
      currency: "R$",
      integer,
      decimal: ",",
      fraction,
    });
  });

  it("recompõe exatamente o mesmo texto de formatMoney", () => {
    for (const value of [0, 1, 99, 123_456, -987_654, Number.MAX_SAFE_INTEGER]) {
      const p = formatMoneyParts(c(value));
      const rebuilt = `${p.negative ? "-" : ""}${p.currency}${NBSP}${p.integer}${p.decimal}${p.fraction}`;
      expect(rebuilt).toBe(formatMoney(c(value)));
    }
  });
});

describe("formatMoneyCompact", () => {
  it("zero", () => {
    expect(formatMoneyCompact(c(0))).toBe(`R$${NBSP}0,00`);
  });

  it.each([
    [1, `R$${NBSP}0,01`],
    [50, `R$${NBSP}0,50`],
    [9_990, `R$${NBSP}99,90`],
    [99_999, `R$${NBSP}999,99`],
  ])("valores pequenos (< R$ 1.000) ficam exatos, sem arredondar: %i → %s", (value, expected) => {
    expect(formatMoneyCompact(c(value))).toBe(expected);
    expect(formatMoneyCompact(c(value))).toBe(formatMoney(c(value)));
  });

  it.each([
    [100_000, `R$${NBSP}1${NBSP}mil`],
    [150_000, `R$${NBSP}1,5${NBSP}mil`],
    [850_000, `R$${NBSP}8,5${NBSP}mil`],
    [854_999, `R$${NBSP}8,5${NBSP}mil`],
    [1_234_567, `R$${NBSP}12,3${NBSP}mil`],
    [99_990_000, `R$${NBSP}999,9${NBSP}mil`],
  ])("milhares: %i → %s", (value, expected) => {
    expect(formatMoneyCompact(c(value))).toBe(expected);
  });

  it.each([
    [100_000_000, `R$${NBSP}1${NBSP}mi`],
    [120_000_000, `R$${NBSP}1,2${NBSP}mi`],
    [4_567_890_123, `R$${NBSP}45,7${NBSP}mi`],
    [150_000_000_000, `R$${NBSP}1,5${NBSP}bi`],
  ])("milhões e bilhões: %i → %s", (value, expected) => {
    expect(formatMoneyCompact(c(value))).toBe(expected);
  });

  it.each([
    [-1, `-R$${NBSP}0,01`],
    [-99_999, `-R$${NBSP}999,99`],
    [-100_000, `-R$${NBSP}1${NBSP}mil`],
    [-850_000, `-R$${NBSP}8,5${NBSP}mil`],
    [-120_000_000, `-R$${NBSP}1,2${NBSP}mi`],
  ])("negativos: %i → %s", (value, expected) => {
    expect(formatMoneyCompact(c(value))).toBe(expected);
  });

  it("o limiar de abreviação é exatamente R$ 1.000,00", () => {
    expect(formatMoneyCompact(c(99_999))).toBe(`R$${NBSP}999,99`);
    expect(formatMoneyCompact(c(100_000))).toBe(`R$${NBSP}1${NBSP}mil`);
    expect(formatMoneyCompact(c(-99_999))).toBe(`-R$${NBSP}999,99`);
    expect(formatMoneyCompact(c(-100_000))).toBe(`-R$${NBSP}1${NBSP}mil`);
  });

  it("formata o maior valor seguro (R$ 90.071.992.547.409,91) sem erro", () => {
    expect(formatMoneyCompact(MAX_CENTS)).toBe(`R$${NBSP}90,1${NBSP}tri`);
  });

  it("aceita outro código de moeda", () => {
    expect(formatMoneyCompact(c(850_000), "USD")).toBe(`US$${NBSP}8,5${NBSP}mil`);
  });

  it("rejeita valores que não são centavos inteiros, como as demais funções", () => {
    expect(() => formatMoneyCompact(10.5 as Cents)).toThrow(RangeError);
    expect(() => formatMoneyCompact(Number.NaN as Cents)).toThrow(RangeError);
  });
});

describe("parseMoney", () => {
  it.each([
    ["1.234,56", 123_456],
    ["1234,56", 123_456],
    ["1234,5", 123_450],
    ["1234", 123_400],
    ["0,01", 1],
    ["0,1", 10],
    ["0", 0],
    ["1.000.000,00", 100_000_000],
    ["R$ 1.234,56", 123_456],
    [`R$${NBSP}1.234,56`, 123_456],
    ["R$10", 1000],
    ["  42,00  ", 4200],
    ["-1.234,56", -123_456],
    [`-R$${NBSP}1.234,56`, -123_456],
    ["R$ -0,99", -99],
    ["90.071.992.547.409,91", Number.MAX_SAFE_INTEGER],
  ])("lê %j como %i centavos", (input, expected) => {
    expect(parseMoney(input)).toBe(expected);
  });

  it("devolve 0 (e não -0) para '-0,00'", () => {
    expect(Object.is(parseMoney("-0,00"), 0)).toBe(true);
  });

  it.each([
    "",
    "   ",
    "R$",
    "-",
    "abc",
    "12a",
    "1,234.56",
    "1.234.5",
    "12.34",
    "1.2345",
    ".123",
    "12,345",
    ",50",
    "1,",
    "1,2,3",
    "--1",
    "-R$ -1",
    "+1",
    "1e3",
    "R$ 1.234,56 R$",
    "90.071.992.547.409,92",
    "999999999999999999999",
  ])("rejeita %j", (input) => {
    expect(parseMoney(input)).toBeNull();
  });

  it("ida e volta: parseMoney(formatMoney(x)) === x", () => {
    const samples = [0, 1, 99, 100, 101, 123_456, -987_654, 100_000_000, Number.MAX_SAFE_INTEGER];
    for (const value of samples) {
      expect(parseMoney(formatMoney(c(value)))).toBe(value);
    }
  });
});

describe("percentOf", () => {
  it.each([
    [0, 10_000, 0],
    [7_999, 10_000, 79],
    [8_000, 10_000, 80],
    [10_000, 10_000, 100],
    [12_550, 10_000, 125],
    [1, 3, 33],
    [2, 3, 66],
    [-1, 3, -34],
    [-3, 3, -100],
  ])("%i de %i = %i%%", (part, whole, expected) => {
    expect(percentOf(c(part), c(whole))).toBe(expected);
  });

  it("é exato com valores no limite seguro", () => {
    expect(percentOf(MAX_CENTS, MAX_CENTS)).toBe(100);
    expect(percentOf(c(Number.MAX_SAFE_INTEGER - 1), MAX_CENTS)).toBe(99);
  });

  it("rejeita base zero ou negativa", () => {
    expect(() => percentOf(c(1), c(0))).toThrow(RangeError);
    expect(() => percentOf(c(1), c(-10))).toThrow(RangeError);
  });
});

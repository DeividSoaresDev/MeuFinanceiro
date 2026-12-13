import { describe, expect, it } from "vitest";

import {
  type IsoDate,
  type YearMonth,
  addDays,
  addMonths,
  addMonthsToYearMonth,
  clampedIsoDate,
  compareIsoDates,
  daysBetween,
  daysInMonth,
  firstDayOfMonth,
  formatCalendarDate,
  formatYearMonth,
  isIsoDate,
  isYearMonth,
  isoDate,
  lastDayOfMonth,
  parseIsoDate,
  toAppDate,
  toIsoDate,
  toYearMonth,
  todayInAppTimeZone,
  yearMonth,
  yearMonthOf,
} from "./dates";

const d = toIsoDate;
const ym = toYearMonth;

describe("validação de datas de calendário", () => {
  it.each(["2026-01-01", "2026-12-31", "2028-02-29", "2000-02-29", "1900-01-01", "9999-12-31"])(
    "aceita %s",
    (value) => {
      expect(isIsoDate(value)).toBe(true);
      expect(toIsoDate(value)).toBe(value);
    },
  );

  it.each([
    ["30 de fevereiro", "2026-02-30"],
    ["29 de fevereiro em ano não bissexto", "2026-02-29"],
    ["1900 não é bissexto (regra dos séculos)", "1900-02-29"],
    ["31 de abril", "2026-04-31"],
    ["mês 13", "2026-13-01"],
    ["mês 00", "2026-00-10"],
    ["dia 00", "2026-01-00"],
    ["dia 32", "2026-01-32"],
    ["sem zero à esquerda", "2026-1-5"],
    ["formato brasileiro", "05/01/2026"],
    ["com horário", "2026-01-05T00:00:00Z"],
    ["ano antes da faixa", "1899-12-31"],
    ["texto vazio", ""],
    ["espaços extras", " 2026-01-05"],
  ])("rejeita %s (%s)", (_label, value) => {
    expect(isIsoDate(value)).toBe(false);
    expect(() => toIsoDate(value)).toThrow(RangeError);
  });

  it("isIsoDate rejeita valores que não são texto", () => {
    expect(isIsoDate(new Date())).toBe(false);
    expect(isIsoDate(20260105)).toBe(false);
    expect(isIsoDate(null)).toBe(false);
  });

  it("monta e decompõe datas", () => {
    expect(isoDate(2026, 3, 5)).toBe("2026-03-05");
    expect(parseIsoDate(d("2026-03-05"))).toEqual({ year: 2026, month: 3, day: 5 });
    expect(() => isoDate(2026, 2, 30)).toThrow(RangeError);
  });
});

describe("daysInMonth", () => {
  it.each([
    [2026, 1, 31],
    [2026, 2, 28],
    [2028, 2, 29],
    [2000, 2, 29],
    [2100, 2, 28],
    [2026, 4, 30],
    [2026, 12, 31],
  ])("%i-%i tem %i dias", (year, month, expected) => {
    expect(daysInMonth(year, month)).toBe(expected);
  });

  it.each([
    [2026, 0],
    [2026, 13],
    [2026, 1.5],
    [1899, 1],
  ])("rejeita %i-%s", (year, month) => {
    expect(() => daysInMonth(year, month)).toThrow(RangeError);
  });
});

describe("clampedIsoDate (dias de fechamento/vencimento)", () => {
  it.each([
    [2026, 2, 31, "2026-02-28"],
    [2028, 2, 31, "2028-02-29"],
    [2026, 2, 29, "2026-02-28"],
    [2026, 4, 31, "2026-04-30"],
    [2026, 1, 31, "2026-01-31"],
    [2026, 12, 31, "2026-12-31"],
    [2026, 6, 1, "2026-06-01"],
  ])("%i-%i dia %i → %s", (year, month, day, expected) => {
    expect(clampedIsoDate(year, month, day)).toBe(expected);
  });

  it.each([0, 32, -1, 1.5])("rejeita dia %s", (day) => {
    expect(() => clampedIsoDate(2026, 1, day)).toThrow(RangeError);
  });
});

describe("toAppDate / todayInAppTimeZone (fuso America/Sao_Paulo)", () => {
  it("a suíte roda no fuso configurado (garante que `npm run test:tz` de fato troca o fuso)", () => {
    const expected = process.env.TEST_TZ ?? "America/Sao_Paulo";
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(expected);
  });

  it("23h59 em São Paulo ainda é o mesmo dia, mesmo já sendo o dia seguinte em UTC", () => {
    // 2026-03-11T02:59:59Z = 2026-03-10 23:59:59 em São Paulo (UTC-3)
    expect(toAppDate(new Date("2026-03-11T02:59:59Z"))).toBe("2026-03-10");
    expect(toAppDate(new Date("2026-03-11T03:00:00Z"))).toBe("2026-03-11");
  });

  it("virada de ano: o Réveillon em São Paulo acontece às 03:00 UTC", () => {
    expect(toAppDate(new Date("2027-01-01T02:59:59.999Z"))).toBe("2026-12-31");
    expect(toAppDate(new Date("2027-01-01T03:00:00Z"))).toBe("2027-01-01");
  });

  it("virada de mês com fevereiro bissexto", () => {
    expect(toAppDate(new Date("2028-03-01T02:00:00Z"))).toBe("2028-02-29");
    expect(toAppDate(new Date("2028-03-01T03:00:00Z"))).toBe("2028-03-01");
  });

  it("respeita o horário de verão histórico (início em 04/11/2018, quando 00:00 não existiu)", () => {
    // Até 03:00Z o Brasil estava em UTC-3; a partir daí, relógios saltaram para 01:00 (UTC-2).
    expect(toAppDate(new Date("2018-11-04T02:59:59Z"))).toBe("2018-11-03");
    expect(toAppDate(new Date("2018-11-04T03:00:00Z"))).toBe("2018-11-04");
    // Durante o horário de verão, a meia-noite local era às 02:00Z.
    expect(toAppDate(new Date("2018-12-01T01:59:59Z"))).toBe("2018-11-30");
    expect(toAppDate(new Date("2018-12-01T02:00:00Z"))).toBe("2018-12-01");
  });

  it("todayInAppTimeZone usa o instante informado", () => {
    expect(todayInAppTimeZone(new Date("2026-12-09T12:00:00Z"))).toBe("2026-12-09");
    expect(isIsoDate(todayInAppTimeZone())).toBe(true);
  });

  it("rejeita instante inválido", () => {
    expect(() => toAppDate(new Date("não é data"))).toThrow(RangeError);
  });
});

describe("addMonths", () => {
  it.each([
    ["2026-01-15", 1, "2026-02-15"],
    ["2026-01-31", 1, "2026-02-28"],
    ["2028-01-31", 1, "2028-02-29"],
    ["2026-03-31", 1, "2026-04-30"],
    ["2026-03-31", -1, "2026-02-28"],
    ["2026-12-15", 1, "2027-01-15"],
    ["2026-12-31", 2, "2027-02-28"],
    ["2027-01-10", -1, "2026-12-10"],
    ["2026-05-20", 12, "2027-05-20"],
    ["2026-05-20", 0, "2026-05-20"],
    ["2026-05-20", 120, "2036-05-20"],
    ["2028-02-29", 12, "2029-02-28"],
  ])("%s %+i mês(es) → %s", (start, months, expected) => {
    expect(addMonths(d(start), months)).toBe(expected);
  });

  it("não acumula o encurtamento ao somar mês a mês a partir da data original", () => {
    const start = d("2026-01-31");
    const series = Array.from({ length: 4 }, (_, i) => addMonths(start, i));
    expect(series).toEqual(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
  });

  it("rejeita quantidade fracionária", () => {
    expect(() => addMonths(d("2026-01-01"), 0.5)).toThrow(RangeError);
  });
});

describe("addDays e daysBetween", () => {
  it.each([
    ["2026-12-31", 1, "2027-01-01"],
    ["2027-01-01", -1, "2026-12-31"],
    ["2026-02-28", 1, "2026-03-01"],
    ["2028-02-28", 1, "2028-02-29"],
    ["2026-01-31", 1, "2026-02-01"],
    ["2026-01-01", 365, "2027-01-01"],
    ["2028-01-01", 366, "2029-01-01"],
  ])("%s %+i dia(s) → %s", (start, days, expected) => {
    expect(addDays(d(start), days)).toBe(expected);
  });

  it("não é afetado pelo dia em que o horário de verão começava (2018-11-04)", () => {
    expect(addDays(d("2018-11-03"), 1)).toBe("2018-11-04");
    expect(addDays(d("2018-11-04"), 1)).toBe("2018-11-05");
    expect(daysBetween(d("2018-11-03"), d("2018-11-05"))).toBe(2);
  });

  it.each([
    ["2026-12-31", "2027-01-01", 1],
    ["2027-01-01", "2026-12-31", -1],
    ["2026-02-01", "2026-03-01", 28],
    ["2028-02-01", "2028-03-01", 29],
    ["2026-01-01", "2026-01-01", 0],
  ])("de %s até %s = %i dia(s)", (from, to, expected) => {
    expect(daysBetween(d(from), d(to))).toBe(expected);
  });

  it("rejeita quantidade de dias fracionária ou não finita", () => {
    expect(() => addDays(d("2026-01-01"), 1.5)).toThrow(RangeError);
    expect(() => addDays(d("2026-01-01"), Number.NaN)).toThrow(RangeError);
    expect(() => addDays(d("2026-01-01"), Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});

describe("validação cruzada com o calendário nativo (Date.UTC)", () => {
  it("addDays e daysBetween batem com Date.UTC em todos os dias de 1900 a 2400", () => {
    const start = d("1900-01-01");
    const startMs = Date.UTC(1900, 0, 1);
    const totalDays = daysBetween(start, d("2400-12-31"));
    expect(totalDays).toBe((Date.UTC(2400, 11, 31) - startMs) / 86_400_000);

    let current = start;
    for (let i = 1; i <= totalDays; i++) {
      current = addDays(current, 1);
      const expected = new Date(startMs + i * 86_400_000).toISOString().slice(0, 10);
      if (current !== expected)
        throw new Error(`divergência no dia ${i}: ${current} ≠ ${expected}`);
    }
    expect(current).toBe("2400-12-31");
  });

  it("saltos grandes em uma única chamada", () => {
    expect(addDays(d("1900-01-01"), 182_986)).toBe("2400-12-31");
    expect(addDays(d("2400-12-31"), -182_986)).toBe("1900-01-01");
    expect(() => addDays(d("9999-12-31"), 1)).toThrow(RangeError);
    expect(() => addDays(d("1900-01-01"), -1)).toThrow(RangeError);
  });
});

describe("compareIsoDates", () => {
  it("ordena cronologicamente, atravessando anos", () => {
    const dates = ["2027-01-01", "2026-12-31", "2026-02-28", "2026-10-01"].map(d);
    expect([...dates].sort(compareIsoDates)).toEqual([
      "2026-02-28",
      "2026-10-01",
      "2026-12-31",
      "2027-01-01",
    ]);
    expect(compareIsoDates(d("2026-01-01"), d("2026-01-01"))).toBe(0);
  });
});

describe("mês de competência (YearMonth)", () => {
  it("valida o formato AAAA-MM", () => {
    expect(isYearMonth("2026-12")).toBe(true);
    expect(isYearMonth("2026-13")).toBe(false);
    expect(isYearMonth("2026-00")).toBe(false);
    expect(isYearMonth("2026-1")).toBe(false);
    expect(isYearMonth("2026-12-01")).toBe(false);
    expect(isYearMonth("1899-12")).toBe(false);
    expect(isYearMonth(202612)).toBe(false);
    expect(() => toYearMonth("12/2026")).toThrow(RangeError);
    expect(() => yearMonth(2026, 13)).toThrow(RangeError);
  });

  it("rejeita quantidade de meses fracionária", () => {
    expect(() => addMonthsToYearMonth(ym("2026-01"), 0.5)).toThrow(RangeError);
  });

  it("extrai o mês de uma data", () => {
    expect(yearMonthOf(d("2026-12-31"))).toBe("2026-12");
  });

  it.each([
    ["2026-12", 1, "2027-01"],
    ["2027-01", -1, "2026-12"],
    ["2026-01", 11, "2026-12"],
    ["2026-01", 12, "2027-01"],
    ["2026-06", 24, "2028-06"],
    ["2026-06", -18, "2024-12"],
    ["2026-06", 0, "2026-06"],
  ])("%s %+i → %s", (start, months, expected) => {
    expect(addMonthsToYearMonth(ym(start), months)).toBe(expected);
  });

  it.each([
    ["2026-02", "2026-02-01", "2026-02-28"],
    ["2028-02", "2028-02-01", "2028-02-29"],
    ["2026-12", "2026-12-01", "2026-12-31"],
    ["2026-04", "2026-04-01", "2026-04-30"],
  ])("%s vai de %s a %s", (month, first, last) => {
    expect(firstDayOfMonth(ym(month))).toBe(first);
    expect(lastDayOfMonth(ym(month))).toBe(last);
  });
});

describe("tipos de data (verificado pelo typecheck)", () => {
  it("texto solto não é IsoDate nem YearMonth", () => {
    // @ts-expect-error — é preciso validar com toIsoDate.
    const date: IsoDate = "2026-02-30";
    // @ts-expect-error — é preciso validar com toYearMonth.
    const month: YearMonth = "2026-13";
    expect([date, month]).toHaveLength(2);
  });
});

describe("formatYearMonth", () => {
  it("formata o mês em pt-BR, em qualquer fuso da máquina", () => {
    expect(formatYearMonth(ym("2026-12"))).toBe("dezembro de 2026");
    expect(formatYearMonth(ym("2026-01"), "long", true)).toBe("Janeiro de 2026");
    expect(formatYearMonth(ym("2026-03"), "short")).toBe("mar.");
    expect(formatYearMonth(ym("2027-02"), "shortYear")).toBe("fev. 2027");
  });
});

describe("formatCalendarDate", () => {
  it("exibe o dia armazenado, sem deslocamento de fuso", () => {
    expect(formatCalendarDate(d("2026-12-05"))).toBe("5 de dezembro de 2026");
    expect(formatCalendarDate(d("2027-01-01"))).toBe("1 de janeiro de 2027");
    expect(formatCalendarDate(d("2026-12-31"))).toBe("31 de dezembro de 2026");
  });

  it("aceita outros formatos", () => {
    expect(formatCalendarDate(d("2026-12-05"), { day: "2-digit", month: "2-digit" })).toBe("05/12");
    expect(formatCalendarDate(d("2026-12-04"), { weekday: "long" })).toBe("sexta-feira");
    expect(formatCalendarDate(d("2026-03-05"), { month: "short" })).toBe("mar.");
  });
});

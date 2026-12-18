import { describe, expect, it } from "vitest";

import type { IsoDate } from "@/shared/lib/dates";

import {
  normalizeSpoken,
  parseSpokenEntry,
  spokenDescription,
  type SpokenCategory,
  type SpokenEntry,
} from "./parse-spoken-entry";

const TODAY = "2026-12-17" as IsoDate;

/** Categorias iniciais do cadastro (DEFAULT_CATEGORIES), com ids legíveis ("expense:Alimentação"). */
const DEFAULTS: SpokenCategory[] = [
  ...[
    "Alimentação",
    "Transporte",
    "Moradia",
    "Saúde",
    "Lazer",
    "Compras",
    "Assinaturas",
    "Educação",
    "Outros",
  ].map((name) => ({ id: `expense:${name}`, kind: "expense" as const, name })),
  ...["Salário", "Renda extra", "Serviços", "Outros"].map((name) => ({
    id: `income:${name}`,
    kind: "income" as const,
    name,
  })),
];
const id = (kind: "expense" | "income", name: string) => `${kind}:${name}`;

const parse = (phrase: string, categories: readonly SpokenCategory[] = DEFAULTS) =>
  parseSpokenEntry(phrase, categories, TODAY);

type Expected = Partial<Pick<SpokenEntry, "kind" | "categoryId" | "occurredOn">> & {
  // Número solto na tabela (em centavos); o resultado é Cents.
  amountCents?: number | null;
  missing?: SpokenEntry["missing"];
};

// Frases como o reconhecimento de voz do navegador as entrega (com e sem acentos, números em
// algarismos ou por extenso).
const PHRASES: readonly [string, Expected][] = [
  // Valor em algarismos
  [
    "acabei de gastar 35 reais no mercado",
    { kind: "expense", amountCents: 3500, categoryId: id("expense", "Alimentação") },
  ],
  ["gastei 35,90 no mercado", { amountCents: 3590 }],
  ["gastei 35.90 no mercado", { amountCents: 3590 }],
  ["paguei R$ 1.200 de aluguel", { amountCents: 120000, categoryId: id("expense", "Moradia") }],
  ["gastei R$35 no Uber", { amountCents: 3500, categoryId: id("expense", "Transporte") }],
  [
    "gastei 1.234,56 no supermercado",
    { amountCents: 123456, categoryId: id("expense", "Alimentação") },
  ],
  [
    "gastei 35 reais e 90 centavos na farmácia",
    { amountCents: 3590, categoryId: id("expense", "Saúde") },
  ],
  ["paguei 50 centavos de pedágio", { amountCents: 50, categoryId: id("expense", "Transporte") }],
  [
    "recebi o salário de 5 mil reais",
    { kind: "income", amountCents: 500000, categoryId: id("income", "Salário") },
  ],
  ["recebi 2 mil e 500 do salário", { kind: "income", amountCents: 250000 }],
  // Valor por extenso
  ["gastei trinta e cinco reais no mercado", { amountCents: 3500 }],
  [
    "paguei mil e duzentos de aluguel",
    { amountCents: 120000, categoryId: id("expense", "Moradia") },
  ],
  [
    "gastei cento e vinte e cinco reais e cinquenta centavos com gasolina",
    { amountCents: 12550, categoryId: id("expense", "Transporte") },
  ],
  ["recebi dois mil e quinhentos de salário", { kind: "income", amountCents: 250000 }],
  [
    "gastei dez mil reais na faculdade",
    { amountCents: 1_000_000, categoryId: id("expense", "Educação") },
  ],
  // Tipo
  [
    "ganhei 300 de freela",
    { kind: "income", amountCents: 30000, categoryId: id("income", "Renda extra") },
  ],
  [
    "recebi um pix de 50 reais",
    { kind: "income", amountCents: 5000, categoryId: id("income", "Outros") },
  ],
  [
    "caiu o salário",
    { kind: "income", amountCents: null, categoryId: id("income", "Salário"), missing: ["amount"] },
  ],
  [
    "entrou 1500 do cliente",
    { kind: "income", amountCents: 150000, categoryId: null, missing: ["categoryId"] },
  ],
  [
    "torrei 200 no shopping",
    { kind: "expense", amountCents: 20000, categoryId: id("expense", "Compras") },
  ],
  [
    "saiu 49,90 da Netflix",
    { kind: "expense", amountCents: 4990, categoryId: id("expense", "Assinaturas") },
  ],
  ["uber 25", { kind: "expense", amountCents: 2500, categoryId: id("expense", "Transporte") }],
  ["almoço 32", { kind: "expense", amountCents: 3200, categoryId: id("expense", "Alimentação") }],
  ["salário 4500", { kind: "income", amountCents: 450000, categoryId: id("income", "Salário") }],
  // Data
  [
    "ontem paguei 80 de luz",
    {
      occurredOn: "2026-12-16" as IsoDate,
      amountCents: 8000,
      categoryId: id("expense", "Moradia"),
    },
  ],
  ["anteontem gastei 12 no ônibus", { occurredOn: "2026-12-15" as IsoDate, amountCents: 1200 }],
  ["antes de ontem gastei 12 no metrô", { occurredOn: "2026-12-15" as IsoDate }],
  [
    "dia 12 paguei 150 no dentista",
    { occurredOn: "2026-12-12" as IsoDate, amountCents: 15000, categoryId: id("expense", "Saúde") },
  ],
  [
    "dia 20 gastei 40 no cinema",
    { occurredOn: "2026-11-20" as IsoDate, amountCents: 4000, categoryId: id("expense", "Lazer") },
  ],
  ["dia primeiro gastei 30 no bar", { occurredOn: "2026-12-01" as IsoDate, amountCents: 3000 }],
  [
    "no dia vinte e cinco paguei 60 de internet",
    { occurredOn: "2026-11-25" as IsoDate, amountCents: 6000 },
  ],
  [
    "gastei R$ 35 em 12/11",
    { occurredOn: "2026-11-12" as IsoDate, amountCents: 3500, missing: ["categoryId"] },
  ],
  [
    "hoje gastei 15 às 14h no lanche",
    { occurredOn: TODAY, amountCents: 1500, categoryId: id("expense", "Alimentação") },
  ],
  // Ambíguas ou sem valor
  ["gastei no mercado", { amountCents: null, missing: ["amount"] }],
  [
    "comprei remédio",
    { amountCents: null, categoryId: id("expense", "Saúde"), missing: ["amount"] },
  ],
  ["comprei 2 pães e 1 leite", { amountCents: null, missing: ["amount", "categoryId"] }],
  ["comprei 2 cafés por 10 reais", { amountCents: 1000, categoryId: id("expense", "Alimentação") }],
  ["comprei 3 cadernos por 45", { amountCents: 4500 }],
  ["comprei um livro de 45 reais", { amountCents: 4500, categoryId: id("expense", "Educação") }],
  ["recebi um", { kind: "income", amountCents: null, missing: ["amount", "categoryId"] }],
  ["gastei 0 reais", { amountCents: null }],
  ["gastei 9999999999 reais", { amountCents: null }],
  ["paguei o salário da diarista 200", { kind: "expense", amountCents: 20000, categoryId: null }],
  ["paguei a conta de água, 89 reais", { amountCents: 8900, categoryId: id("expense", "Moradia") }],
];

describe("parseSpokenEntry: frases reais", () => {
  it.each(PHRASES)("%s", (phrase, expected) => {
    const result = parse(phrase);
    const { missing, ...fields } = expected;
    expect(result).toMatchObject(fields);
    if (missing) expect(result.missing).toEqual(missing);
  });

  it("tem pelo menos 30 frases", () => {
    expect(PHRASES.length).toBeGreaterThanOrEqual(30);
  });
});

describe("parseSpokenEntry: categorias do usuário", () => {
  const withMarket: SpokenCategory[] = [
    ...DEFAULTS,
    { id: "mercado", kind: "expense", name: "Mercado" },
  ];

  it("prefere o nome de uma categoria do próprio usuário ao sinônimo", () => {
    const result = parse("acabei de gastar 35 reais no mercado", withMarket);
    expect(result.categoryId).toBe("mercado");
    expect(result.assumed).not.toContain("categoryId");
  });

  it("marca como suposição a categoria achada por sinônimo", () => {
    expect(parse("gastei 35 no mercado").assumed).toContain("categoryId");
    expect(parse("recebi o salário de 5 mil").assumed).not.toContain("categoryId");
  });

  it("ignora categorias arquivadas", () => {
    const archived = [
      ...DEFAULTS,
      { id: "mercado", kind: "expense", name: "Mercado", archived: true },
    ] as const;
    expect(parse("gastei 35 no mercado", archived).categoryId).toBe(id("expense", "Alimentação"));
  });

  it("compara sem acento, sem diferença de maiúsculas e aceita plural", () => {
    const custom: SpokenCategory[] = [
      { id: "pets", kind: "expense", name: "Pet shop" },
      { id: "farm", kind: "expense", name: "Farmácias" },
    ];
    expect(parse("gastei 80 no PET SHOP", custom).categoryId).toBe("pets");
    expect(parse("gastei 20 na farmacia", custom).categoryId).toBe("farm");
  });

  it("não reconhece nomes genéricos como Outros", () => {
    expect(parse("paguei outro café de 8").categoryId).toBe(id("expense", "Alimentação"));
  });

  it("sem categorias, marca a categoria como faltando", () => {
    expect(parse("gastei 35 no mercado", []).missing).toEqual(["categoryId"]);
  });

  it("com verbo de despesa, não usa categoria de receita", () => {
    expect(parse("paguei o salário de 1500").categoryId).toBeNull();
  });
});

describe("parseSpokenEntry: suposições", () => {
  it("sem verbo, assume despesa e marca o tipo como suposição", () => {
    const result = parse("35 reais");
    expect(result.kind).toBe("expense");
    expect(result.assumed).toContain("kind");
  });

  it("sem data, usa hoje e marca como suposição", () => {
    expect(parse("gastei 35").occurredOn).toBe(TODAY);
    expect(parse("gastei 35").assumed).toContain("occurredOn");
    expect(parse("ontem gastei 35").assumed).not.toContain("occurredOn");
  });

  it("dia que não existe no mês volta para hoje", () => {
    const result = parse("dia 31 paguei 10"); // 31 de novembro não existe
    expect(result.occurredOn).toBe(TODAY);
    expect(result.assumed).toContain("occurredOn");
  });

  it("o número do dia não vira valor", () => {
    expect(parse("dia 12 paguei").amountCents).toBeNull();
  });

  it("números grudados em letras não viram valor", () => {
    expect(parse("gastei 35 reais no mercado voz-mabc12-x7y8z").amountCents).toBe(3500);
    expect(parse("comprei pizza-4queijos").amountCents).toBeNull();
  });
});

describe("spokenDescription", () => {
  it("limpa espaços, pontuação final e começa com maiúscula", () => {
    expect(spokenDescription("  gastei   35 no mercado. ")).toBe("Gastei 35 no mercado");
  });

  it("corta em 120 caracteres sem partir palavra", () => {
    const long = `gastei 35 ${"no mercado do bairro ".repeat(10)}`;
    const description = spokenDescription(long);
    expect(description.length).toBeLessThanOrEqual(120);
    expect(long.trim().startsWith(description.toLowerCase())).toBe(true);
  });

  it("remove caracteres de controle", () => {
    expect(spokenDescription("gastei\u000735")).toBe("Gastei 35");
  });
});

describe("normalizeSpoken", () => {
  it("tira acentos e deixa em minúsculas", () => {
    expect(normalizeSpoken("Alimentação SAÚDE Ônibus")).toBe("alimentacao saude onibus");
  });
});

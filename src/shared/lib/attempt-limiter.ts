// Limite de tentativas por chave (IP, e-mail) em janela deslizante. Função pura do relógio: o
// instante entra como parâmetro, para testar sem esperar.
//
// Guarda só os instantes das tentativas, em memória. A quantidade de chaves é limitada: ao
// passar de `maxKeys`, as chaves sem tentativas na janela saem primeiro e, se ainda faltar
// espaço, as mais antigas (um ataque com muitas chaves não esgota a memória).

export type LimiterConfig = {
  /** Tentativas permitidas dentro da janela. */
  max: number;
  /** Tamanho da janela, em milissegundos. */
  windowMs: number;
  /** Máximo de chaves guardadas. */
  maxKeys?: number;
};

export type LimitCheck = { allowed: true } | { allowed: false; retryAfterMs: number };

export class AttemptLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly maxKeys: number;

  constructor(private readonly config: LimiterConfig) {
    if (!Number.isInteger(config.max) || config.max < 1) throw new Error("max inválido");
    if (!(config.windowMs > 0)) throw new Error("windowMs inválido");
    this.maxKeys = config.maxKeys ?? 10_000;
  }

  /** Ainda há tentativas livres para a chave? Não registra nada. */
  check(key: string, now: number): LimitCheck {
    const recent = this.recent(key, now);
    if (recent.length < this.config.max) return { allowed: true };
    const oldest = recent[0] ?? now;
    return { allowed: false, retryAfterMs: Math.max(0, oldest + this.config.windowMs - now) };
  }

  /** Registra uma tentativa. */
  record(key: string, now: number): void {
    const recent = this.recent(key, now);
    recent.push(now);
    this.hits.delete(key); // reinsere no fim: a ordem do Map é a da última atividade
    this.hits.set(key, recent);
    this.evict(now);
  }

  /** Verifica e, se permitido, já registra (para limites que contam toda tentativa). */
  consume(key: string, now: number): LimitCheck {
    const result = this.check(key, now);
    if (result.allowed) this.record(key, now);
    return result;
  }

  /** Esquece a chave (ex.: login bem-sucedido zera as falhas daquele e-mail). */
  reset(key: string): void {
    this.hits.delete(key);
  }

  /** Quantidade de chaves guardadas (para testes). */
  get size(): number {
    return this.hits.size;
  }

  private recent(key: string, now: number): number[] {
    const since = now - this.config.windowMs;
    return (this.hits.get(key) ?? []).filter((t) => t > since);
  }

  private evict(now: number): void {
    if (this.hits.size <= this.maxKeys) return;
    const since = now - this.config.windowMs;
    for (const [key, times] of this.hits) {
      if (!times.some((t) => t > since)) this.hits.delete(key);
    }
    for (const key of this.hits.keys()) {
      if (this.hits.size <= this.maxKeys) break;
      this.hits.delete(key);
    }
  }
}

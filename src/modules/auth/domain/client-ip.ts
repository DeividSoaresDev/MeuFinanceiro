// IP do visitante para o limite de tentativas. Na Vercel, `x-real-ip` e `x-forwarded-for` são
// definidos pela própria plataforma (o valor enviado pelo cliente é sobrescrito). Fora dela (ex.:
// `next dev`), costuma não haver cabeçalho: todos caem na mesma chave, o que só torna o limite
// mais rígido. O valor nunca é registrado em log.

type HeaderReader = { get(name: string): string | null };

const UNKNOWN = "desconhecido";
// IPv4 ou IPv6 (sem validar cada octeto: basta impedir chaves arbitrárias e longas).
const IP_PATTERN = /^[0-9a-fA-F.:]{2,45}$/;

export function clientIpFrom(headers: HeaderReader): string {
  const candidates = [
    headers.get("x-real-ip"),
    headers.get("x-forwarded-for")?.split(",")[0] ?? null,
  ];
  for (const raw of candidates) {
    const ip = raw?.trim();
    if (ip && IP_PATTERN.test(ip)) return ip.toLowerCase();
  }
  return UNKNOWN;
}

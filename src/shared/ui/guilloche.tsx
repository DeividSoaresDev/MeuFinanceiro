import { cn } from "cn";

/**
 * Gravura guilhochê — o padrão de linhas finas entrelaçadas da impressão de segurança das
 * cédulas. É o elemento visual de assinatura do MeuFinanceiro e aparece em poucos lugares
 * (o cartão de Resultado do mês no painel; no máximo um por tela), para não perder força.
 *
 * Gerada por funções periódicas: uma faixa de ondas moduladas e uma roseta (curva de
 * hipotrocoide). Determinística, sem aleatoriedade: o SVG é idêntico no servidor e no cliente.
 */

const WIDTH = 640;
const HEIGHT = 260;

function round(n: number): string {
  return n.toFixed(1);
}

function wavePaths(): string[] {
  const paths: string[] = [];
  const lines = 26;
  for (let i = 0; i < lines; i++) {
    const phase = (i / lines) * Math.PI * 2;
    let d = "";
    for (let step = 0; step <= 160; step++) {
      const x = (step / 160) * WIDTH;
      const t = (x / WIDTH) * Math.PI * 2;
      const envelope = 46 + 18 * Math.cos(t * 0.5 + phase * 0.25);
      const y =
        HEIGHT * 0.62 + envelope * Math.sin(t * 1.5 + phase) * Math.cos(t * 0.75 - phase / 3);
      d += `${step === 0 ? "M" : "L"}${round(x)} ${round(y)}`;
    }
    paths.push(d);
  }
  return paths;
}

function rosettePath(): string {
  // Hipotrocoide: R = raio fixo, r = raio do círculo que rola, k = distância do traço.
  const R = 84;
  const r = 30;
  const k = 62;
  const cx = WIDTH - 118;
  const cy = HEIGHT * 0.36;
  const turns = r / gcd(R, r); // fecha a curva
  const steps = 1800;
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2 * turns;
    const x = cx + (R - r) * Math.cos(t) + k * Math.cos(((R - r) / r) * t);
    const y = cy + (R - r) * Math.sin(t) - k * Math.sin(((R - r) / r) * t);
    d += `${i === 0 ? "M" : "L"}${round(x)} ${round(y)}`;
  }
  return d;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

// Calculado uma vez por processo: o desenho não depende de dados.
const WAVES = wavePaths();
const ROSETTE = rosettePath();

export function Guilloche({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="xMaxYMid slice"
      className={cn("pointer-events-none text-note-line", className)}
    >
      <g fill="none" stroke="currentColor" strokeWidth={0.6} vectorEffect="non-scaling-stroke">
        <g strokeOpacity={0.16}>
          {WAVES.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
        <path d={ROSETTE} strokeOpacity={0.2} />
      </g>
    </svg>
  );
}

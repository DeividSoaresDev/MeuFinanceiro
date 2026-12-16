import { cn } from "cn";

/**
 * Gravura guilhochê: uma única roseta (hipotrocoide) em traço fino, como as das cédulas.
 * Aparece só no cartão de Resultado do mês, atenuada, parcialmente cortada pela borda.
 * Determinística, sem aleatoriedade: o SVG é idêntico no servidor e no cliente.
 */

const SIZE = 320;

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function rosettePath(): string {
  // R = raio fixo, r = raio do círculo que rola, k = distância do traço ao centro dele.
  const R = 84;
  const r = 30;
  const k = 62;
  const c = SIZE / 2;
  const turns = r / gcd(R, r); // fecha a curva
  const steps = 1800;
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2 * turns;
    const x = c + (R - r) * Math.cos(t) + k * Math.cos(((R - r) / r) * t);
    const y = c + (R - r) * Math.sin(t) - k * Math.sin(((R - r) / r) * t);
    d += `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

// Calculado uma vez por processo: o desenho não depende de dados.
const ROSETTE = rosettePath();

export function Guilloche({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className={cn("pointer-events-none text-note-line", className)}
    >
      <path
        d={ROSETTE}
        fill="none"
        stroke="currentColor"
        strokeWidth={0.6}
        strokeOpacity={0.16}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

import { cn } from "cn";

/**
 * Microfone no traço da marca (BrandMark): linha fina, sem preenchimento, pontas redondas. As
 * duas riscas dentro da cápsula lembram a gravura da cédula. Decorativo: o texto do botão diz
 * o que ele faz.
 */
export function MicrophoneIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-5 shrink-0", className)}
    >
      <rect x="9" y="2.75" width="6" height="11.5" rx="3" strokeWidth={1.3} />
      <path d="M10.75 6.75h2.5M10.75 9.25h2.5" strokeWidth={0.8} />
      <path d="M5.75 11.25a6.25 6.25 0 0 0 12.5 0" strokeWidth={1.3} />
      <path d="M12 17.5v3.25M9 20.75h6" strokeWidth={1.3} />
    </svg>
  );
}

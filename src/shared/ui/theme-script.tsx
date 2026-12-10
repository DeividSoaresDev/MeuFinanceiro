// Aplica o tema salvo antes da primeira pintura, evitando o "piscar" de claro para escuro.
// Mantido mínimo e sem dados externos: lê apenas a preferência local "mf-theme".
export const THEME_STORAGE_KEY = "mf-theme";

const script = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}

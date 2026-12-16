import { Button } from "@/shared/ui/button";

import { signOutAction } from "../application/actions";

/** Formulário com Server Action: funciona mesmo antes de o JavaScript carregar. */
export function SignOutButton() {
  return (
    <form action={signOutAction}>
      {/* Só texto: curto o bastante para o cabeçalho caber em 360 px sem rolagem horizontal. */}
      <Button
        type="submit"
        variant="ghost"
        className="h-11 px-2 text-muted-foreground hover:text-foreground sm:px-3"
      >
        Sair
      </Button>
    </form>
  );
}

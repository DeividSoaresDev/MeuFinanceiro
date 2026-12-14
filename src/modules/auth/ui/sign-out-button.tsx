import { LogOut } from "lucide-react";

import { Button } from "@/shared/ui/button";

import { signOutAction } from "../application/actions";

/** Formulário com Server Action: funciona mesmo antes de o JavaScript carregar. */
export function SignOutButton() {
  return (
    <form action={signOutAction}>
      {/* No celular, só o ícone (o texto continua para leitores de tela): o cabeçalho precisa
          caber em 360 px sem rolagem horizontal. */}
      <Button type="submit" variant="ghost" className="h-9 px-2.5 sm:px-3" title="Sair">
        <LogOut aria-hidden />
        <span className="max-sm:sr-only">Sair</span>
      </Button>
    </form>
  );
}

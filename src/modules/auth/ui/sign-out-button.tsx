import { LogOut } from "lucide-react";

import { Button } from "@/shared/ui/button";

import { signOutAction } from "../application/actions";

/** Formulário com Server Action: funciona mesmo antes de o JavaScript carregar. */
export function SignOutButton() {
  return (
    <form action={signOutAction}>
      <Button type="submit" variant="ghost" className="h-9 px-3">
        <LogOut aria-hidden />
        Sair
      </Button>
    </form>
  );
}

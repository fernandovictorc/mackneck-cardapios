import { useState } from "react";
import { LogOut, ShoppingBag } from "lucide-react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { lovable } from "@/integrations/lovable/index";
import { useAccount } from "@/lib/account";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

export function AccountSheet({
  open,
  onOpenChange,
  onOrders,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOrders: () => void;
}) {
  const { user, ready, signOut } = useAccount();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function login(provider: "google" | "lovable") {
    setBusy(true);
    setError(null);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
      });
      if (result.error) throw new Error("Não foi possível entrar. Tente novamente.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível entrar.");
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    setBusy(true);
    setError(null);
    try {
      await signOut();
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível sair.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="menu-panel w-full max-w-full overflow-y-auto px-5 sm:max-w-md">
        <SheetHeader className="pr-12 text-left">
          <SheetTitle className="font-display text-3xl">Sua conta</SheetTitle>
          <SheetDescription>Seu carrinho e seus pedidos, em qualquer dispositivo.</SheetDescription>
        </SheetHeader>
        {!ready ? (
          <p role="status" className="mt-6 text-sm">
            Carregando sua conta…
          </p>
        ) : user ? (
          <div className="mt-6 space-y-4">
            <p className="break-all text-sm">
              Conectado como <strong>{user.email ?? "cliente Macneck"}</strong>
            </p>
            <Button className="h-12 w-full rounded-full" onClick={onOrders}>
              <ShoppingBag aria-hidden="true" />
              Carrinho e pedidos
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              className="h-12 w-full rounded-full"
              onClick={() => void logout()}
            >
              <LogOut aria-hidden="true" />
              {busy ? "Saindo…" : "Sair da conta"}
            </Button>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            <p className="mb-5 text-sm leading-6 text-muted-foreground">
              Explore sem login. Entre para mesclar seu carrinho local e salvar pedidos na sua
              conta.
            </p>
            <Button
              variant="outline"
              disabled={busy}
              className="google-sign-in h-12 w-full gap-2.5 rounded-full px-3 text-sm font-medium [&_svg]:size-[18px]"
              onClick={() => void login("google")}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                />
              </svg>
              Continuar com Google
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              className="h-12 w-full rounded-full [&_svg]:size-[18px]"
              onClick={() => void login("lovable")}
            >
              <LovableMark />
              Continuar com Lovable
            </Button>
            {busy ? (
              <p role="status" className="text-sm">
                Abrindo login…
              </p>
            ) : null}
          </div>
        )}
        {error ? (
          <p role="alert" className="mt-4 text-sm">
            {error}
          </p>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

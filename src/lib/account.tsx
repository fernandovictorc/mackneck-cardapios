import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

const AccountContext = createContext<{
  user: User | null;
  ready: boolean;
  signOut: () => Promise<void>;
}>({ user: null, ready: false, signOut: async () => {} });
export function AccountProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    let changed = false;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      changed = true;
      void queryClient.cancelQueries({ queryKey: ["account-storefront"] });
      queryClient.removeQueries({ queryKey: ["account-storefront"] });
      setUser(session?.user ?? null);
      setReady(true);
    });
    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (alive && !changed) {
          setUser(data.session?.user ?? null);
          setReady(true);
        }
      })
      .catch(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, [queryClient]);
  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error("Não foi possível sair. Tente novamente.");
    setUser(null);
  }
  return (
    <AccountContext.Provider value={{ user, ready, signOut }}>{children}</AccountContext.Provider>
  );
}
export function useAccount() {
  return useContext(AccountContext);
}

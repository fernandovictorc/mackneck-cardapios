import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useAccount } from "@/lib/account";
import { getStorefront } from "@/lib/storefront.functions";
import {
  getAccountStorefront,
  mergeLocalCart,
  updateAccountStorefront,
} from "@/lib/account-storefront.functions";
import {
  clearGuestCart,
  newGuestCart,
  onPlatformResume,
  readGuestCart,
  saveGuestCart,
  type GuestCart,
} from "@/lib/platform";
import { addToCart, setCartQuantity, type Cart } from "@/lib/cart";
import type { StorefrontAction } from "@/lib/storefront";

const emptyAccount = {
  cart: {} as Cart,
  cartId: null as string | null,
  revision: 0,
  orders: [] as Awaited<ReturnType<typeof getAccountStorefront>>["orders"],
};
export function useStorefront() {
  const account = useAccount();
  const queryClient = useQueryClient();
  const fetchAccount = useServerFn(getAccountStorefront);
  const fetchLegacy = useServerFn(getStorefront);
  const merge = useServerFn(mergeLocalCart);
  const update = useServerFn(updateAccountStorefront);
  const [local, setLocal] = useState<GuestCart | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const attempted = useRef(new Set<string>());
  const completed = useRef(new Set<string>());
  const identity = useRef(account.user?.id);
  identity.current = account.user?.id;
  const key = ["account-storefront", account.user?.id ?? "none"];
  const query = useQuery({
    queryKey: key,
    queryFn: () => fetchAccount(),
    enabled: account.ready && Boolean(account.user),
    retry: false,
  });
  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        const stored = readGuestCart();
        if (stored) {
          if (active) setLocal(stored);
          return;
        }
        const legacy = await fetchLegacy();
        if (!active) return;
        const draft = newGuestCart(legacy.cart);
        if (Object.keys(draft.cart).length) saveGuestCart(draft);
        setLocal(draft);
      } catch {
        if (active) {
          setLocal(newGuestCart());
          setLocalError(
            "Não foi possível recuperar o carrinho local. Permita o armazenamento neste navegador e tente novamente.",
          );
        }
      }
    }
    void initialize();
    return () => {
      active = false;
    };
  }, [fetchLegacy]);
  const sync = useMutation({
    mutationFn: ({ draft }: { draft: GuestCart; userId: string }) =>
      merge({
        data: {
          batchId: draft.id,
          items: Object.entries(draft.cart).map(([product_id, quantity]) => ({
            product_id,
            quantity,
          })),
        },
      }),
    onSuccess: (data, variables) => {
      completed.current.add(`${variables.userId}:${variables.draft.id}`);
      try {
        clearGuestCart(variables.draft.id);
      } catch {
        setLocalError(
          "Carrinho sincronizado. Não foi possível limpar o armazenamento local; tente novamente.",
        );
      }
      if (identity.current !== variables.userId) return;
      queryClient.setQueryData(["account-storefront", variables.userId], data);
      setLocal({ id: variables.draft.id, cart: {} });
    },
  });
  const { mutate: synchronize } = sync;
  useEffect(() => {
    if (!account.ready || !account.user || !local) return;
    const id = `${account.user.id}:${local.id}`;
    if (attempted.current.has(id) || completed.current.has(id)) return;
    attempted.current.add(id);
    synchronize({ draft: local, userId: account.user.id });
  }, [account.ready, account.user, local, synchronize]);
  useEffect(
    () =>
      onPlatformResume(() => {
        if (identity.current)
          void queryClient.invalidateQueries({
            queryKey: ["account-storefront", identity.current],
          });
      }),
    [queryClient],
  );
  const mutation = useMutation({
    mutationFn: ({ action }: { action: StorefrontAction; userId: string }) =>
      update({ data: action }),
    onSuccess: (data, variables) => {
      if (identity.current !== variables.userId) return;
      queryClient.setQueryData(["account-storefront", variables.userId], data);
      if (variables.action.action === "checkout")
        toast.success("Pedido salvo com sucesso", {
          description: "Sem pagamento ou envio externo.",
        });
      if (variables.action.action === "editOrder") toast.success("Pedido atualizado");
      if (variables.action.action === "removeOrder") toast.success("Pedido removido");
    },
    onError: (error, variables) => {
      if (identity.current !== variables.userId) return;
      toast.error(error.message);
      void queryClient.invalidateQueries({ queryKey: ["account-storefront", variables.userId] });
    },
  });
  const waitingForSync = Boolean(
    account.user && local && !completed.current.has(`${account.user.id}:${local.id}`),
  );
  const canAdjustFailedSync =
    sync.isError &&
    (sync.error.message.includes("99 unidades") || sync.error.message.includes("produto local"));
  async function change(action: StorefrontAction) {
    if (!local || !account.ready || mutation.isPending || sync.isPending) return;
    if (!account.user || (waitingForSync && canAdjustFailedSync)) {
      let cart = local.cart;
      if (action.action === "add") {
        if ((cart[action.productId ?? ""] ?? 0) >= 99)
          throw new Error("Escolha no máximo 99 unidades por produto.");
        cart = addToCart(cart, action.productId ?? "");
      } else if (action.action === "set")
        cart = setCartQuantity(cart, action.productId ?? "", action.quantity ?? 0);
      else if (action.action === "clear") cart = {};
      else throw new Error("Entre na sua conta para salvar pedidos.");
      const draft = newGuestCart(cart);
      try {
        saveGuestCart(draft);
        setLocalError(null);
      } catch {
        throw new Error("Não foi possível salvar no navegador. Permita o armazenamento local.");
      }
      setLocal(draft);
      return;
    }
    if (waitingForSync)
      throw new Error("Sincronize os itens locais antes de alterar ou finalizar.");
    await mutation.mutateAsync({ action, userId: account.user.id });
  }
  function retry() {
    setLocalError(null);
    if (account.user && local && waitingForSync)
      synchronize({ draft: local, userId: account.user.id });
    else if (account.user) {
      mutation.reset();
      void query.refetch();
    } else {
      try {
        const draft = readGuestCart();
        if (draft) setLocal(draft);
      } catch {
        setLocalError("Permita o armazenamento local para recuperar o carrinho.");
      }
    }
  }
  const state = account.user ? (query.data ?? emptyAccount) : emptyAccount;
  return {
    ...state,
    cart: !account.user || waitingForSync ? (local?.cart ?? {}) : state.cart,
    user: account.user,
    busy:
      !account.ready ||
      !local ||
      mutation.isPending ||
      sync.isPending ||
      Boolean(account.user && query.isPending),
    syncing: sync.isPending,
    waitingForSync,
    error:
      localError ??
      (waitingForSync ? sync.error?.message : null) ??
      mutation.error?.message ??
      query.error?.message ??
      null,
    change,
    retry,
  };
}

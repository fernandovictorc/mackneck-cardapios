import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { Cart } from "./cart";
import type { StorefrontAction } from "./storefront";
import { sessionHash } from "./storefront.server";

export async function readAccountStorefront(client: SupabaseClient<Database>, userId: string) {
  const { data: cart, error: cartError } = await client
    .from("carts")
    .select("id,revision,cart_items(product_id,quantity)")
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  const { data: orders, error: orderError } = await client
    .from("orders")
    .select(
      "id,revision,total_cents,created_at,order_items(id,product_name,quantity,unit_price_cents)",
    )
    .eq("user_id", userId)
    .is("removed_at", null)
    .order("created_at", { ascending: false })
    .order("id")
    .limit(10);
  if (cartError || orderError)
    throw new Error("Não foi possível carregar seus pedidos. Tente novamente.");
  return {
    cart: Object.fromEntries(
      (cart?.cart_items ?? []).map((i) => [i.product_id, i.quantity]),
    ) as Cart,
    cartId: cart?.id ?? null,
    revision: cart?.revision ?? 0,
    orders: (orders ?? []).map((o) => ({
      id: o.id,
      revision: o.revision,
      total: o.total_cents / 100,
      createdAt: o.created_at,
      items: o.order_items.map((i) => ({
        id: i.id,
        name: i.product_name,
        quantity: i.quantity,
        unitPrice: i.unit_price_cents / 100,
      })),
    })),
  };
}
export function operationError(message: string): Error {
  if (message.includes("INVALID_QUANTITY"))
    return new Error(
      "A soma não pode ultrapassar 99 unidades por produto. Ajuste os itens locais e tente novamente.",
    );
  if (message.includes("UNAVAILABLE_PRODUCT"))
    return new Error("Um produto local não está disponível. Remova-o e tente novamente.");
  if (message.includes("STALE_ORDER"))
    return new Error(
      "O pedido mudou em outra janela. Cancele a edição para conferir a versão atualizada.",
    );
  if (message.includes("STALE_CART"))
    return new Error("O carrinho mudou em outra janela. Confira os itens atualizados.");
  if (message.includes("PRICE_CHANGED"))
    return new Error("O preço mudou. Confira o total atualizado antes de finalizar.");
  if (message.includes("EMPTY_ORDER"))
    return new Error("Mantenha pelo menos um item ou use Remover pedido.");
  if (message.includes("EMPTY_CART")) return new Error("Adicione um produto antes de finalizar.");
  if (message.includes("INVALID_ORDER"))
    return new Error("Este pedido não está mais disponível. Atualize a lista.");
  return new Error(
    "Não foi possível sincronizar. Tente novamente; os itens locais foram mantidos.",
  );
}
export async function mutateAccountStorefront(
  client: SupabaseClient<Database>,
  userId: string,
  action: StorefrontAction,
) {
  const { error } = await client.rpc("account_storefront", {
    p_action: action.action,
    ...(action.action !== "init" ? { p_revision: action.revision } : {}),
    ...(action.action === "add" || action.action === "set" || action.action === "clear"
      ? { p_product_id: action.productId ?? "", p_quantity: action.quantity ?? 0 }
      : {}),
    ...(action.action === "checkout"
      ? { p_cart_id: action.cartId, p_total_cents: action.totalCents }
      : {}),
    ...(action.action === "editOrder" || action.action === "removeOrder"
      ? { p_order_id: action.orderId, p_items: action.action === "editOrder" ? action.items : [] }
      : {}),
  });
  if (error) throw operationError(error.message);
  return readAccountStorefront(client, userId);
}
export async function mergeAndClaim(
  client: SupabaseClient<Database>,
  userId: string,
  batchId: string,
  items: Array<{ product_id: string; quantity: number }>,
) {
  const { error } = await client.rpc("merge_account_cart", { p_batch_id: batchId, p_items: items });
  if (error) throw operationError(error.message);
  const hash = await sessionHash(false);
  if (hash) {
    // The auth middleware verified the user; only this server-issued capability can claim legacy data.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: claimError } = await supabaseAdmin.rpc("claim_guest_storefront", {
      p_user_id: userId,
      p_session_hash: hash,
    });
    if (claimError) throw operationError(claimError.message);
  }
  return readAccountStorefront(client, userId);
}

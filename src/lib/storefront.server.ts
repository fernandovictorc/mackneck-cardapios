import { createClient } from "@supabase/supabase-js";
import {
  getCookie,
  setCookie,
  setResponseHeader,
  getRequestUrl,
} from "@tanstack/react-start/server";
import type { Database } from "@/integrations/supabase/types";
import type { Product } from "./menu";
import type { Cart } from "./cart";
import type { StorefrontAction } from "./storefront";

export async function sessionHash(create: boolean) {
  setResponseHeader("Cache-Control", "private, no-store");
  let token = getCookie("macneck-cart");
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    if (!create) return null;
    token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    const secure = getRequestUrl().protocol === "https:";
    setCookie("macneck-cart", token, {
      httpOnly: true,
      secure,
      sameSite: secure ? "none" : "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function catalog() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  const client = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (headers.get("Authorization") === `Bearer ${key}` && key.startsWith("sb_"))
          headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
  const products: Product[] = [];
  let offset = 0;
  for (;;) {
    const { data, error } = await client
      .from("products")
      .select("id,name,description,price_cents,image,category,tag")
      .order("sort_order")
      .order("id")
      .range(offset, offset + 199);
    if (error) throw new Error("Não foi possível carregar o cardápio. Tente novamente.");
    if (!data.length) break;
    for (const p of data)
      products.push({
        id: p.id,
        name: p.name,
        description: p.description,
        price: p.price_cents / 100,
        image: p.image,
        category: p.category,
        ...(p.tag ? { tag: p.tag } : {}),
      });
    offset += data.length;
  }
  return products;
}

async function snapshot(hash: string | null) {
  const products = await catalog();
  const empty = {
    products,
    cart: {} as Cart,
    cartId: null as string | null,
    revision: 0,
    initialized: Boolean(hash),
    orders: [] as Array<{
      id: string;
      revision: number;
      total: number;
      createdAt: string;
      items: Array<{ id: string; name: string; quantity: number; unitPrice: number }>;
    }>,
  };
  if (!hash) return empty;
  // An unguessable, server-issued cookie is the guest's capability. Never accept a session identity from input.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: cart, error: cartError } = await supabaseAdmin
    .from("carts")
    .select("id,revision,cart_items(product_id,quantity)")
    .eq("session_hash", hash)
    .is("user_id", null)
    .eq("status", "active")
    .maybeSingle();
  const { data: orders, error: orderError } = await supabaseAdmin
    .from("orders")
    .select(
      "id,revision,total_cents,created_at,order_items(id,product_name,quantity,unit_price_cents)",
    )
    .eq("session_hash", hash)
    .is("user_id", null)
    .is("removed_at", null)
    .order("created_at", { ascending: false })
    .order("id")
    .limit(10);
  if (cartError || orderError)
    throw new Error("Não foi possível recuperar seu carrinho. Tente novamente.");
  return {
    ...empty,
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

export async function readStorefront() {
  return snapshot(await sessionHash(false));
}

export async function mutateStorefront(action: StorefrontAction) {
  const hash = await sessionHash(action.action === "init");
  if (!hash)
    throw new Error(
      "Seu navegador precisa permitir cookies para salvar o carrinho. Recarregue a página.",
    );
  if (action.action === "init") return snapshot(hash);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const result =
    action.action === "editOrder" || action.action === "removeOrder"
      ? await supabaseAdmin.rpc("manage_saved_order", {
          p_session_hash: hash,
          p_order_id: action.orderId,
          p_revision: action.revision,
          p_action: action.action === "editOrder" ? "edit" : "remove",
          p_items: action.action === "editOrder" ? action.items : [],
        })
      : action.action === "checkout"
        ? await supabaseAdmin.rpc("finalize_order", {
            p_session_hash: hash,
            p_cart_id: action.cartId,
            p_revision: action.revision,
            p_total_cents: action.totalCents,
          })
        : await supabaseAdmin.rpc("change_cart", {
            p_session_hash: hash,
            p_action: action.action,
            p_product_id: action.productId ?? "",
            p_quantity: action.quantity ?? 0,
            p_revision: action.revision,
          });
  if (result.error) {
    const message = result.error.message;
    if (message.includes("STALE_ORDER"))
      throw new Error(
        "O pedido mudou em outra janela. Cancele a edição e confira os dados atualizados.",
      );
    if (message.includes("INVALID_ORDER"))
      throw new Error("Este pedido não está mais disponível. Atualize a lista.");
    if (message.includes("EMPTY_ORDER"))
      throw new Error("Mantenha pelo menos um item ou use Remover pedido.");
    if (message.includes("PRICE_CHANGED"))
      throw new Error("O preço mudou. Confira o total atualizado antes de finalizar.");
    if (message.includes("STALE_CART"))
      throw new Error("O carrinho mudou em outra janela. Confira os itens atualizados.");
    if (message.includes("UNAVAILABLE_PRODUCT"))
      throw new Error("Um produto não está mais disponível. Remova-o do carrinho.");
    if (message.includes("INVALID_QUANTITY"))
      throw new Error("Escolha entre 1 e 99 unidades por produto.");
    if (message.includes("EMPTY_CART")) throw new Error("Adicione um produto antes de finalizar.");
    console.error("Cart operation failed", result.error.code);
    throw new Error("Não foi possível salvar. Tente novamente; seu pedido não será duplicado.");
  }
  return snapshot(hash);
}

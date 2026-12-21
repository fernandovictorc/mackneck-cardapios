// @vitest-environment node
import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// These integration tests require the Lovable Cloud environment. Cleanup touches only this test's random session.
const available = Boolean(process.env["SUPABASE_SERVICE_ROLE_KEY"] && process.env["SUPABASE_URL"]);
describe.skipIf(!available)("pedidos no Lovable Cloud", () => {
  let hash: string;
  beforeEach(() => {
    hash = randomBytes(32).toString("hex");
  });
  afterEach(async () => {
    const { data: orders } = await supabaseAdmin
      .from("orders")
      .select("id")
      .eq("session_hash", hash);
    for (const order of orders ?? [])
      await supabaseAdmin.from("order_items").delete().eq("order_id", order.id);
    await supabaseAdmin.from("orders").delete().eq("session_hash", hash);
    const { data: carts } = await supabaseAdmin.from("carts").select("id").eq("session_hash", hash);
    for (const cart of carts ?? [])
      await supabaseAdmin.from("cart_items").delete().eq("cart_id", cart.id);
    await supabaseAdmin.from("carts").delete().eq("session_hash", hash);
  });
  async function add(revision = 0) {
    const result = await supabaseAdmin.rpc("change_cart", {
      p_session_hash: hash,
      p_action: "add",
      p_product_id: "smash-da-casa",
      p_quantity: 0,
      p_revision: revision,
    });
    expect(result.error).toBeNull();
    if (!result.data) throw new Error("Missing cart");
    return result.data;
  }
  it("persiste a quantidade sem sobrescrever alterações de outra janela", async () => {
    const cartId = await add();
    const stale = await supabaseAdmin.rpc("change_cart", {
      p_session_hash: hash,
      p_action: "add",
      p_product_id: "smash-da-casa",
      p_quantity: 0,
      p_revision: 0,
    });
    expect(stale.error?.message).toContain("STALE_CART");
    const { data } = await supabaseAdmin
      .from("cart_items")
      .select("quantity")
      .eq("cart_id", cartId)
      .single();
    expect(data?.quantity).toBe(1);
  });
  it("salva total e itens uma única vez mesmo em duas finalizações simultâneas", async () => {
    const cartId = await add();
    await add(1);
    const input = { p_session_hash: hash, p_cart_id: cartId, p_revision: 2, p_total_cents: 6980 };
    const [a, b] = await Promise.all([
      supabaseAdmin.rpc("finalize_order", input),
      supabaseAdmin.rpc("finalize_order", input),
    ]);
    expect(a.error).toBeNull();
    expect(b.error).toBeNull();
    expect(a.data).toBe(b.data);
    const { data: orders } = await supabaseAdmin
      .from("orders")
      .select("total_cents,order_items(quantity,unit_price_cents,line_total_cents)")
      .eq("session_hash", hash);
    expect(orders).toHaveLength(1);
    expect(orders?.[0]?.total_cents).toBe(6980);
    expect(orders?.[0]?.order_items).toEqual([
      { quantity: 2, unit_price_cents: 3490, line_total_cents: 6980 },
    ]);
  });
  it("rejeita total adulterado sem criar um pedido parcial", async () => {
    const cartId = await add();
    const result = await supabaseAdmin.rpc("finalize_order", {
      p_session_hash: hash,
      p_cart_id: cartId,
      p_revision: 1,
      p_total_cents: 1,
    });
    expect(result.error?.message).toContain("PRICE_CHANGED");
    const { count } = await supabaseAdmin
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("session_hash", hash);
    expect(count).toBe(0);
  });
  it("não permite finalizar um carrinho de outra sessão", async () => {
    const cartId = await add();
    const result = await supabaseAdmin.rpc("finalize_order", {
      p_session_hash: randomBytes(32).toString("hex"),
      p_cart_id: cartId,
      p_revision: 1,
      p_total_cents: 3490,
    });
    expect(result.error?.message).toContain("INVALID_CART");
  });
  it("bloqueia a leitura direta de pedidos pelo visitante", async () => {
    const cartId = await add();
    await supabaseAdmin.rpc("finalize_order", {
      p_session_hash: hash,
      p_cart_id: cartId,
      p_revision: 1,
      p_total_cents: 3490,
    });
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const client = createClient(process.env["SUPABASE_URL"]!, key, {
      auth: { persistSession: false },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          headers.delete("Authorization");
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
      },
    });
    const result = await client.from("orders").select("id");
    expect(result.error?.code).toBe("42501");
    expect(result.data).toBeNull();
  });
});

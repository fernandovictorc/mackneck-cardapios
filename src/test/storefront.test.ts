import { describe, expect, it } from "vitest";
import { storefrontActionSchema } from "@/lib/storefront";

describe("persistência do carrinho", () => {
  it("não aceita quantidades fracionadas", () => {
    expect(
      storefrontActionSchema.safeParse({
        action: "set",
        productId: "smash-da-casa",
        quantity: 1.5,
        revision: 0,
      }).success,
    ).toBe(false);
  });
  it("exige produto e quantidade para atualizar o carrinho", () => {
    expect(storefrontActionSchema.safeParse({ action: "set", revision: 0 }).success).toBe(false);
  });
  it("exige carrinho, revisão e total para finalizar", () => {
    expect(
      storefrontActionSchema.safeParse({ action: "checkout", cartId: "missing" }).success,
    ).toBe(false);
    expect(
      storefrontActionSchema.safeParse({
        action: "checkout",
        cartId: "00000000-0000-4000-8000-000000000001",
        revision: 1,
        totalCents: 3490,
      }).success,
    ).toBe(true);
  });
  it("exige identificação, revisão e pelo menos um item positivo ao editar pedidos", () => {
    const input = {
      action: "editOrder",
      orderId: "00000000-0000-4000-8000-000000000001",
      revision: 0,
      items: [{ id: "00000000-0000-4000-8000-000000000002", quantity: 2 }],
    };
    expect(storefrontActionSchema.safeParse(input).success).toBe(true);
    expect(
      storefrontActionSchema.safeParse({ ...input, items: [{ ...input.items[0], quantity: 0 }] })
        .success,
    ).toBe(false);
    expect(
      storefrontActionSchema.safeParse({ ...input, items: [{ ...input.items[0], quantity: 1.5 }] })
        .success,
    ).toBe(false);
    expect(
      storefrontActionSchema.safeParse({ ...input, items: [input.items[0], input.items[0]] })
        .success,
    ).toBe(false);
    expect(
      storefrontActionSchema.safeParse({ action: "removeOrder", orderId: input.orderId }).success,
    ).toBe(false);
  });
});

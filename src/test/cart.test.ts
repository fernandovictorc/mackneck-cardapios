import { describe, expect, it } from "vitest";

import { addToCart, getCartItemCount, getCartTotal, setCartQuantity } from "@/lib/cart";
import { products } from "./fixtures/products";

describe("carrinho", () => {
  it("soma uma unidade toda vez que o mesmo produto é adicionado", () => {
    const withOne = addToCart({}, "smash-da-casa");
    const withTwo = addToCart(withOne, "smash-da-casa");

    expect(withTwo["smash-da-casa"]).toBe(2);
    expect(getCartItemCount(withTwo)).toBe(2);
  });

  it("calcula o total usando a quantidade de cada produto", () => {
    const cart = { "smash-da-casa": 2, "pudim-caramelo": 1 };

    expect(getCartTotal(cart, products)).toBeCloseTo(87.8);
  });

  it("remove o produto quando sua quantidade chega a zero", () => {
    const cart = addToCart({}, "smash-da-casa");
    const updated = setCartQuantity(cart, "smash-da-casa", 0);

    expect(updated["smash-da-casa"]).toBeUndefined();
    expect(getCartItemCount(updated)).toBe(0);
  });
});

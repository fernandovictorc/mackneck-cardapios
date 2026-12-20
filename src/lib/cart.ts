import type { Product } from "./menu";

export type Cart = Record<string, number>;

export function addToCart(cart: Cart, productId: string): Cart {
  return { ...cart, [productId]: (cart[productId] ?? 0) + 1 };
}

export function setCartQuantity(cart: Cart, productId: string, quantity: number): Cart {
  if (quantity <= 0) {
    const { [productId]: removed, ...remaining } = cart;
    void removed;
    return remaining;
  }

  return { ...cart, [productId]: quantity };
}

export function getCartItemCount(cart: Cart) {
  return Object.values(cart).reduce((total, quantity) => total + quantity, 0);
}

export function getCartTotal(cart: Cart, catalog: readonly Product[]) {
  return catalog.reduce((total, product) => total + product.price * (cart[product.id] ?? 0), 0);
}

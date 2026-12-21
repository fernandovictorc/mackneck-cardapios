export const categoryOptions = [
  "Todos",
  "Lanches",
  "Pratos",
  "Para dividir",
  "Doces & bebidas",
] as const;

export type MenuCategory = Exclude<(typeof categoryOptions)[number], "Todos">;

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  category: string;
  tag?: string;
}

const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function formatPrice(value: number) {
  return currencyFormatter.format(value);
}

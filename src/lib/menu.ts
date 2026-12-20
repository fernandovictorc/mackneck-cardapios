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
  category: MenuCategory;
  tag?: string;
}

export const products = [
  {
    id: "smash-da-casa",
    name: "Smash da Casa",
    description: "Dois smash burgers, cheddar, cebola caramelizada e molho Macneck no brioche.",
    price: 34.9,
    image: "/images/brasa-burger.jpg",
    category: "Lanches",
    tag: "O favorito",
  },
  {
    id: "croque-mac",
    name: "Croque Mac",
    description: "Pão de fermentação natural, presunto, gruyère e um bechamel bem cremoso.",
    price: 29,
    image: "/images/croque-monsieur.jpg",
    category: "Lanches",
  },
  {
    id: "pappardelle-ragu",
    name: "Pappardelle ao Ragu",
    description: "Massa fresca, ragu de carne cozido lentamente, parmesão e manjericão.",
    price: 52,
    image: "/images/pappardelle-ragu.jpg",
    category: "Pratos",
    tag: "Da cozinha",
  },
  {
    id: "frango-pure",
    name: "Frango & Purê",
    description: "Frango crocante com ervas, purê sedoso de batatas e manteiga tostada.",
    price: 46,
    image: "/images/frango-pure.jpg",
    category: "Pratos",
  },
  {
    id: "batatas-da-casa",
    name: "Batatas da Casa",
    description: "Batatas rústicas com alecrim, flor de sal e maionese de alho assado.",
    price: 22,
    image: "/images/batatas-rusticas.jpg",
    category: "Para dividir",
    tag: "Vai bem com tudo",
  },
  {
    id: "burrata-tomates",
    name: "Burrata & Tomates",
    description: "Burrata cremosa, tomates confitados, manjericão e crostini de sourdough.",
    price: 38,
    image: "/images/burrata-tomates.jpg",
    category: "Para dividir",
  },
  {
    id: "pudim-caramelo",
    name: "Pudim de Caramelo",
    description: "Clássico pudim de leite, liso e delicado, com calda dourada de caramelo.",
    price: 18,
    image: "/images/pudim-caramelo.jpg",
    category: "Doces & bebidas",
    tag: "Final feliz",
  },
  {
    id: "limonada-macneck",
    name: "Limonada Macneck",
    description: "Limão siciliano, gelo e um toque de alecrim. Leve, cítrica e refrescante.",
    price: 12,
    image: "/images/limonada-casa.jpg",
    category: "Doces & bebidas",
  },
] satisfies readonly Product[];

const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function formatPrice(value: number) {
  return currencyFormatter.format(value);
}

import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatPrice, type Product } from "@/lib/menu";

interface ProductCardProps {
  product: Product;
  quantity: number;
  disabled?: boolean;
  onAdd: (product: Product) => void;
}

export function ProductCard({ product, quantity, onAdd, disabled }: ProductCardProps) {
  return (
    <article
      aria-labelledby={`product-${product.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-border/70 bg-card shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-float"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-secondary">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
        />
        {product.tag ? (
          <span className="absolute left-4 top-4 rounded-full bg-card/95 px-3 py-1.5 text-xs font-bold text-card-foreground shadow-sm backdrop-blur">
            {product.tag}
          </span>
        ) : null}
        {quantity > 0 ? (
          <span className="absolute right-4 top-4 rounded-full bg-highlight px-3 py-1.5 text-xs font-bold text-highlight-foreground shadow-sm">
            {quantity} no carrinho
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className="mb-2 text-[0.7rem] font-bold uppercase tracking-[0.16em] text-muted-foreground">
          {product.category}
        </p>
        <h3
          id={`product-${product.id}`}
          className="font-display text-2xl font-semibold tracking-tight"
        >
          {product.name}
        </h3>
        <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">{product.description}</p>

        <div className="mt-6 flex items-center justify-between gap-3">
          <span className="text-lg font-extrabold tracking-tight">
            {formatPrice(product.price)}
          </span>
          <Button
            disabled={disabled}
            onClick={() => onAdd(product)}
            className="h-11 rounded-full px-5 font-bold"
          >
            <Plus aria-hidden="true" />
            Adicionar
          </Button>
        </div>
      </div>
    </article>
  );
}

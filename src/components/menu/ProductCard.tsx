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
      className="group flex h-full flex-col overflow-hidden rounded-[1.25rem] border border-border/70 bg-card shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-float"
    >
      <div className="relative aspect-[1.15/1] sm:aspect-[4/3] overflow-hidden bg-secondary">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
        />
        {product.tag ? (
          <span className="absolute bottom-2 left-2 right-2 w-fit max-w-[calc(100%_-_1rem)] rounded-full bg-card/95 px-2 py-1 text-[0.55rem] sm:bottom-3 sm:left-3 sm:px-3 sm:py-1.5 sm:text-xs font-bold text-card-foreground shadow-sm backdrop-blur">
            {product.tag}
          </span>
        ) : null}
        {quantity > 0 ? (
          <span className="absolute right-2 top-2 rounded-full bg-highlight px-2 py-1 text-[0.6rem] sm:right-3 sm:top-3 sm:text-xs font-bold text-highlight-foreground shadow-sm">
            {quantity} no carrinho
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-5">
        <p className="mb-1.5 text-[0.55rem] sm:text-[0.65rem] font-bold uppercase tracking-[0.16em] text-muted-foreground">
          {product.category}
        </p>
        <h3
          id={`product-${product.id}`}
          className="font-display text-lg font-semibold leading-tight tracking-tight sm:text-2xl"
        >
          {product.name}
        </h3>
        <p className="mt-2 flex-1 text-[0.7rem] leading-5 sm:text-sm sm:leading-6 text-muted-foreground">
          {product.description}
        </p>

        <div className="mt-4 grid gap-3 sm:mt-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <span className="text-base font-extrabold sm:text-lg tracking-tight">
            {formatPrice(product.price)}
          </span>
          <Button
            disabled={disabled}
            onClick={() => onAdd(product)}
            className="h-11 w-full rounded-xl px-3 text-xs font-bold sm:w-auto sm:rounded-full sm:px-4 sm:text-sm"
          >
            <Plus aria-hidden="true" />
            Adicionar
          </Button>
        </div>
      </div>
    </article>
  );
}

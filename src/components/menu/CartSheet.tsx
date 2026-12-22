import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { Cart } from "@/lib/cart";
import { formatPrice, type Product } from "@/lib/menu";

interface CartSheetProps {
  cart: Cart;
  products: Product[];
  orders: Array<{
    id: string;
    total: number;
    createdAt: string;
    items: Array<{ name: string; quantity: number; unitPrice: number }>;
  }>;
  busy: boolean;
  error: string | null;
  onRetry: () => void;
  onCheckout: () => void;
  onQuantityChange: (productId: string, quantity: number) => void;
  onClear: () => void;
}

export function CartSheet({
  cart,
  products,
  orders,
  busy,
  error,
  onRetry,
  onCheckout,
  onQuantityChange,
  onClear,
}: CartSheetProps) {
  const lines = products.flatMap((product) => {
    const quantity = cart[product.id] ?? 0;
    return quantity > 0 ? [{ product, quantity }] : [];
  });
  const unavailable = Object.keys(cart).filter(
    (id) => !products.some((product) => product.id === id),
  );
  const total = lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0);

  return (
    <SheetContent className="flex w-full max-w-full flex-col gap-0 overflow-y-auto border-l-border bg-background p-0 sm:max-w-md">
      <SheetHeader className="border-b px-6 py-6 pr-14 text-left">
        <SheetTitle className="font-display text-3xl font-semibold">Seu carrinho</SheetTitle>
        <SheetDescription>Revise seus itens e ajuste as quantidades.</SheetDescription>
      </SheetHeader>

      <div className="px-6 pt-3" aria-live="polite">
        <p className="text-xs text-muted-foreground">
          {busy ? "Salvando carrinho…" : "Carrinho salvo neste navegador."}
        </p>
        {error ? (
          <div role="alert">
            <p className="mt-2 text-sm">{error}</p>
            <Button variant="outline" className="mt-2" disabled={busy} onClick={onRetry}>
              Tentar novamente
            </Button>
          </div>
        ) : null}
      </div>
      {unavailable.length > 0 ? (
        <div className="px-6 pt-3">
          <p className="text-sm">Remova os produtos indisponíveis antes de finalizar.</p>
          {unavailable.map((id) => (
            <Button
              key={id}
              disabled={busy}
              variant="outline"
              onClick={() => onQuantityChange(id, 0)}
            >
              Remover produto indisponível ({id})
            </Button>
          ))}
        </div>
      ) : null}
      {lines.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-8 py-16 text-center">
          <div className="mb-5 flex size-16 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
            <ShoppingBag className="size-7" aria-hidden="true" />
          </div>
          <h3 className="font-display text-2xl font-semibold">Seu carrinho está vazio</h3>
          <p className="mt-2 max-w-xs text-sm leading-6 text-muted-foreground">
            Explore o cardápio e adicione algo gostoso para começar seu resumo.
          </p>
          <SheetClose asChild>
            <Button className="mt-6 rounded-full px-6">Explorar o cardápio</Button>
          </SheetClose>
        </div>
      ) : (
        <>
          <ul className="min-h-24 flex-1 space-y-5 overflow-y-auto px-6 py-6">
            {lines.map(({ product, quantity }) => (
              <li key={product.id} className="grid grid-cols-[5rem_minmax(0,1fr)] gap-4">
                <img
                  src={product.image}
                  alt=""
                  className="size-20 rounded-2xl object-cover"
                  loading="lazy"
                />
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-bold">{product.name}</h3>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {formatPrice(product.price)} cada
                      </p>
                    </div>
                    <Button
                      disabled={busy}
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onQuantityChange(product.id, 0)}
                      aria-label={`Remover ${product.name}`}
                      className="-mr-2 -mt-1 shrink-0 text-muted-foreground"
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="flex items-center rounded-full border bg-card p-1">
                      <Button
                        disabled={busy}
                        variant="ghost"
                        size="icon-xs"
                        className="rounded-full"
                        onClick={() => onQuantityChange(product.id, quantity - 1)}
                        aria-label={`Diminuir quantidade de ${product.name}`}
                      >
                        <Minus aria-hidden="true" />
                      </Button>
                      <span
                        aria-label={`Quantidade de ${product.name}`}
                        className="w-7 text-center text-sm font-bold"
                      >
                        {quantity}
                      </span>
                      <Button
                        disabled={busy}
                        variant="ghost"
                        size="icon-xs"
                        className="rounded-full"
                        onClick={() => onQuantityChange(product.id, quantity + 1)}
                        aria-label={`Aumentar quantidade de ${product.name}`}
                      >
                        <Plus aria-hidden="true" />
                      </Button>
                    </div>
                    <span className="text-sm font-extrabold">
                      {formatPrice(product.price * quantity)}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-auto border-t bg-secondary/50 px-6 py-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Total do pedido</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Sem pagamento ou envio externo.
                </p>
              </div>
              <span className="font-display text-3xl font-semibold">{formatPrice(total)}</span>
            </div>
            <Button
              disabled={busy || unavailable.length > 0}
              onClick={onCheckout}
              className="mt-5 h-12 w-full rounded-full font-bold"
            >
              {busy ? "Salvando…" : "Finalizar e salvar pedido"}
            </Button>
            <SheetClose asChild>
              <Button variant="outline" className="mt-3 h-12 w-full rounded-full font-bold">
                Continuar escolhendo
              </Button>
            </SheetClose>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={onClear}
              className="mt-2 w-full rounded-full text-muted-foreground"
            >
              Limpar carrinho
            </Button>
          </div>
        </>
      )}
      {orders.length > 0 ? (
        <section
          aria-label="Pedidos salvos"
          className="max-h-72 shrink-0 overflow-y-auto border-t px-6 py-4"
        >
          <h3 className="font-bold">Pedidos salvos</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Últimos 10 pedidos deste navegador. Registrados, sem pagamento.
          </p>
          <ul className="mt-3 space-y-4">
            {orders.map((order) => (
              <li key={order.id} className="rounded-xl border bg-card p-3">
                <p className="text-sm font-bold">
                  Pedido #{order.id.slice(0, 8)} · {formatPrice(order.total)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {new Date(order.createdAt).toLocaleString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                  })}
                </p>
                <ul className="mt-2 text-xs">
                  {order.items.map((item, index) => (
                    <li key={index}>
                      {item.quantity} × {item.name} · {formatPrice(item.unitPrice * item.quantity)}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </SheetContent>
  );
}

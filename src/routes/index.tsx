import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useHydrated } from "@tanstack/react-router";
import { ArrowUpRight, BookOpen, Search, SearchX, ShoppingBag, Utensils } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { storefrontQuery } from "@/lib/storefront-query";
import { updateStorefront } from "@/lib/storefront.functions";
import type { StorefrontAction } from "@/lib/storefront";

import { CartSheet } from "@/components/menu/CartSheet";
import { ProductCard } from "@/components/menu/ProductCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetTrigger } from "@/components/ui/sheet";
import { getCartItemCount, getCartTotal } from "@/lib/cart";
import { categoryOptions, formatPrice, type Product } from "@/lib/menu";

const menuSearchSchema = z.object({
  q: z.string().optional(),
  categoria: z.string().optional(),
});

export const Route = createFileRoute("/")({
  validateSearch: menuSearchSchema,
  loader: ({ context }) => context.queryClient.ensureQueryData(storefrontQuery()),
  errorComponent: () => (
    <div className="p-8 text-center">
      <h1 className="font-display text-3xl">Não foi possível carregar o cardápio</h1>
      <p className="mt-3">Verifique sua conexão e tente novamente.</p>
      <Button className="mt-4" onClick={() => window.location.reload()}>
        Tentar novamente
      </Button>
    </div>
  ),
  notFoundComponent: () => <p className="p-8">Cardápio não encontrado.</p>,
  head: () => ({
    meta: [
      { title: "Macneck | Cardápio digital" },
      {
        name: "description",
        content: "Explore o cardápio Macneck, escolha seus favoritos e monte seu carrinho.",
      },
      { property: "og:title", content: "Macneck | Cardápio digital" },
      {
        property: "og:description",
        content: "Comida boa, sem complicação. Monte seu carrinho com os favoritos da Macneck.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const hydrated = useHydrated();
  const { q = "", categoria = "Todos" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: state } = useSuspenseQuery(storefrontQuery());
  const { products, cart } = state;
  const queryClient = useQueryClient();
  const update = useServerFn(updateStorefront);
  const mutation = useMutation({
    mutationFn: (variables: { data: StorefrontAction }) => update(variables),
    onSuccess: (data, variables) => {
      queryClient.setQueryData(storefrontQuery().queryKey, data);
      if (variables.data.action === "add")
        toast.success("Produto adicionado", {
          description: "Seu carrinho foi salvo.",
          action: { label: "Ver carrinho", onClick: () => setCartOpen(true) },
        });
      if (variables.data.action === "editOrder") toast.success("Pedido atualizado");
      if (variables.data.action === "removeOrder") toast.success("Pedido removido");
      if (variables.data.action === "checkout")
        toast.success("Pedido salvo com sucesso", {
          description: "Sem pagamento ou envio externo.",
        });
    },
    onError: (error) => {
      toast.error(error.message);
      void queryClient.invalidateQueries({ queryKey: storefrontQuery().queryKey });
    },
  });
  const { mutate, isPending } = mutation;
  useEffect(() => {
    if (!state.initialized) mutate({ data: { action: "init" } });
  }, [state.initialized, mutate]);
  const busy = isPending || !state.initialized || !hydrated;
  function changeCart(action: StorefrontAction) {
    if (!busy) mutate({ data: action });
  }
  const [cartOpen, setCartOpen] = useState(false);

  const activeCategory = categoryOptions.find((option) => option === categoria) ?? "Todos";
  const itemCount = getCartItemCount(cart);
  const cartTotal = getCartTotal(cart, products);

  const filteredProducts = useMemo(() => {
    const normalizedQuery = q.trim().toLocaleLowerCase("pt-BR");

    return products.filter((product) => {
      const matchesCategory = activeCategory === "Todos" || product.category === activeCategory;
      const matchesQuery =
        normalizedQuery.length === 0 ||
        `${product.name} ${product.description}`
          .toLocaleLowerCase("pt-BR")
          .includes(normalizedQuery);

      return matchesCategory && matchesQuery;
    });
  }, [activeCategory, q, products]);

  function updateQuery(value: string) {
    void navigate({
      to: ".",
      replace: true,
      resetScroll: false,
      search: (previous) => ({
        ...(previous.categoria ? { categoria: previous.categoria } : {}),
        ...(value ? { q: value } : {}),
      }),
    });
  }

  function updateCategory(category: string) {
    void navigate({
      to: ".",
      resetScroll: false,
      search: (previous) => ({
        ...(previous.q ? { q: previous.q } : {}),
        ...(category !== "Todos" ? { categoria: category } : {}),
      }),
    });
  }

  function clearFilters() {
    void navigate({ to: ".", search: {}, resetScroll: false });
  }

  function handleCartOpenChange(open: boolean) {
    setCartOpen(open);
    if (open) toast.dismiss();
  }

  function handleAdd(product: Product) {
    changeCart({ action: "add", productId: product.id, revision: state.revision });
  }

  return (
    <Sheet open={cartOpen} onOpenChange={handleCartOpenChange}>
      <div id="topo" className="min-h-screen bg-background pb-28 text-foreground sm:pb-0">
        <header className="sticky top-0 z-40 border-b border-border/60 bg-background/90 backdrop-blur-xl">
          <div className="mx-auto grid h-18 max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 sm:flex sm:h-20 sm:justify-between sm:px-8 lg:px-10">
            <a href="#topo" className="min-w-0">
              <span className="font-display text-3xl font-bold tracking-[-0.04em]">
                macneck<span className="text-primary">.</span>
              </span>
              <span className="mt-0.5 block text-[0.65rem] font-bold uppercase tracking-[0.2em] text-muted-foreground sm:hidden">
                Seu próximo favorito
              </span>
            </a>
            <div className="flex items-center gap-4">
              <span className="hidden text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground sm:block">
                Cardápio digital
              </span>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  disabled={!hydrated}
                  aria-label={`Carrinho, ${itemCount} ${itemCount === 1 ? "item" : "itens"}`}
                  className="h-11 rounded-full px-4 font-bold sm:px-5"
                >
                  <ShoppingBag aria-hidden="true" />
                  <span className="hidden sm:inline">Carrinho</span>
                  <span className="flex min-w-6 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-xs text-primary-foreground">
                    {itemCount}
                  </span>
                </Button>
              </SheetTrigger>
            </div>
          </div>
        </header>

        <main>
          <section
            aria-label="Bem-vindo à Macneck"
            className="mx-auto max-w-7xl px-4 pt-5 sm:px-8 sm:pt-8 lg:px-10"
          >
            <div className="menu-welcome relative isolate grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-3 overflow-hidden rounded-[1.75rem] bg-hero p-5 text-hero-foreground sm:grid-cols-[minmax(0,1fr)_15rem] sm:gap-8 sm:p-8 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-12 lg:p-8">
              <div className="min-w-0 lg:col-start-2 lg:row-start-1">
                <p className="mb-3 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-highlight sm:text-xs">
                  À sua escolha. Do seu jeito.
                </p>
                <h1 className="font-display text-[1.8rem] font-semibold leading-[1.06] tracking-[-0.04em] sm:text-4xl lg:text-5xl">
                  Comida boa.
                  <span className="mt-1 block italic text-highlight">Sem complicação.</span>
                </h1>
                <p className="mt-4 hidden max-w-md text-sm leading-6 text-hero-foreground/80 sm:block">
                  Descubra seus favoritos, monte o carrinho e aproveite cada escolha.
                </p>
                <Button
                  asChild
                  className="mt-5 h-11 rounded-full bg-highlight px-4 text-xs font-bold text-highlight-foreground hover:bg-highlight/90 sm:px-5 sm:text-sm"
                >
                  <a href="#cardapio">
                    Explorar o cardápio
                    <ArrowUpRight aria-hidden="true" />
                  </a>
                </Button>
              </div>
              <div className="relative lg:col-start-1 lg:row-start-1">
                <img
                  src="/images/brasa-burger.jpg"
                  alt="Smash da Casa com cheddar e cebola caramelizada"
                  fetchPriority="high"
                  decoding="async"
                  width={800}
                  height={800}
                  className="aspect-square w-full rounded-[1.25rem] object-cover shadow-float sm:rounded-[1.75rem] lg:aspect-[4/3]"
                />
                <span className="absolute -bottom-2 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-full bg-card px-4 py-2 text-xs font-bold text-card-foreground shadow-card sm:block">
                  O favorito da casa
                </span>
              </div>
            </div>
            <p className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Utensils className="size-3.5" aria-hidden="true" />
              Escolha, adicione e confira seu pedido.
            </p>
          </section>

          <section id="cardapio" className="scroll-mt-20">
            <div className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-12 lg:px-10">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
                    Encontre seu favorito
                  </p>
                  <h2 className="mt-1 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
                    O cardápio
                  </h2>
                </div>
                <p className="shrink-0 pb-1 text-[0.65rem] text-muted-foreground sm:text-sm">
                  {filteredProducts.length}{" "}
                  {filteredProducts.length === 1 ? "item encontrado" : "itens encontrados"}
                </p>
              </div>

              <div className="sticky top-18 z-20 -mx-4 mt-5 space-y-3 border-b border-border/60 bg-background/95 px-4 py-3 backdrop-blur-xl sm:top-20 sm:-mx-2 sm:mt-6 sm:px-2">
                <div className="relative w-full sm:max-w-xl">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    type="search"
                    value={q}
                    onChange={(event) => updateQuery(event.target.value)}
                    placeholder="O que você quer comer?"
                    aria-label="Buscar no cardápio"
                    suppressHydrationWarning
                    className="h-12 rounded-2xl border-border bg-card pl-12 pr-5 shadow-xs"
                  />
                </div>

                <div
                  className="menu-categories flex gap-2 overflow-x-auto pb-1"
                  aria-label="Filtrar por categoria"
                >
                  {categoryOptions.map((category) => (
                    <Button
                      key={category}
                      variant={activeCategory === category ? "default" : "outline"}
                      onClick={() => updateCategory(category)}
                      aria-pressed={activeCategory === category}
                      className="h-11 shrink-0 rounded-full px-4 text-xs font-bold sm:px-5"
                    >
                      {category}
                    </Button>
                  ))}
                </div>
              </div>

              {filteredProducts.length > 0 ? (
                <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-7 sm:gap-5 lg:grid-cols-3">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      quantity={cart[product.id] ?? 0}
                      onAdd={handleAdd}
                      disabled={busy}
                    />
                  ))}
                </div>
              ) : (
                <div className="mt-9 flex flex-col items-center rounded-3xl border border-dashed bg-card px-6 py-16 text-center">
                  <SearchX className="size-8 text-muted-foreground" aria-hidden="true" />
                  <h3 className="mt-4 font-display text-2xl font-semibold">Nada por aqui</h3>
                  <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
                    Tente buscar outro nome ou voltar para todas as categorias.
                  </p>
                  <Button onClick={clearFilters} variant="outline" className="mt-6 rounded-full">
                    Limpar filtros
                  </Button>
                </div>
              )}
            </div>
          </section>
        </main>

        <footer className="border-t bg-card">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
            <p className="font-display text-2xl font-bold tracking-tight">
              macneck<span className="text-primary">.</span>
            </p>
            <p className="text-sm text-muted-foreground">Sabores que aproximam.</p>
          </div>
        </footer>

        <nav
          aria-label="Navegação do cardápio"
          className="menu-dock fixed inset-x-4 bottom-4 z-30 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-[1.5rem] border border-border bg-card/95 p-2 shadow-float backdrop-blur-xl sm:hidden"
        >
          <a
            href="#cardapio"
            className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-4 text-primary"
          >
            <BookOpen className="size-5" aria-hidden="true" />
            <span className="text-[0.6rem] font-bold">Cardápio</span>
          </a>
          <SheetTrigger asChild>
            <Button disabled={!hydrated} className="h-12 min-w-0 rounded-2xl px-3">
              <ShoppingBag className="shrink-0" aria-hidden="true" />
              <span className="truncate text-xs font-bold">Ver carrinho ({itemCount})</span>
              <span className="ml-auto shrink-0 text-xs font-bold">{formatPrice(cartTotal)}</span>
            </Button>
          </SheetTrigger>
        </nav>

        <CartSheet
          cart={cart}
          products={products}
          orders={state.orders}
          busy={busy}
          error={mutation.error?.message ?? null}
          onRetry={() => mutate({ data: { action: "init" } })}
          onEditOrder={(orderId, revision, items) =>
            mutation
              .mutateAsync({ data: { action: "editOrder", orderId, revision, items } })
              .then(() => undefined)
          }
          onRemoveOrder={(orderId, revision) =>
            changeCart({ action: "removeOrder", orderId, revision })
          }
          onQuantityChange={(productId, quantity) =>
            changeCart({ action: "set", productId, quantity, revision: state.revision })
          }
          onClear={() => changeCart({ action: "clear", revision: state.revision })}
          onCheckout={() => {
            if (state.cartId)
              changeCart({
                action: "checkout",
                cartId: state.cartId,
                revision: state.revision,
                totalCents: Math.round(cartTotal * 100),
              });
          }}
        />
      </div>
    </Sheet>
  );
}

import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useHydrated } from "@tanstack/react-router";
import { ArrowDown, Search, SearchX, ShoppingBag } from "lucide-react";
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
      <div id="topo" className="min-h-screen bg-background text-foreground">
        <header className="sticky top-0 z-40 border-b border-border/60 bg-background/90 backdrop-blur-xl">
          <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
            <a href="#topo" className="font-display text-3xl font-bold tracking-[-0.04em]">
              macneck<span className="text-primary">.</span>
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
          <section className="overflow-hidden bg-hero text-hero-foreground">
            <div className="mx-auto grid max-w-7xl lg:min-h-[35rem] lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
              <div className="px-5 py-14 sm:px-8 sm:py-20 lg:px-10 lg:py-24">
                <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-hero-foreground/25 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-hero-foreground/80">
                  <span className="size-1.5 rounded-full bg-highlight" />
                  Bem-vindo à Macneck
                </div>
                <h1 className="max-w-2xl font-display text-5xl font-semibold leading-[0.98] tracking-[-0.045em] sm:text-6xl lg:text-7xl">
                  Comida boa.
                  <span className="mt-2 block italic text-highlight">Sem complicação.</span>
                </h1>
                <p className="mt-6 max-w-lg text-base leading-7 text-hero-foreground/75 sm:text-lg">
                  Do primeiro smash ao último pedaço de pudim. Escolha seus favoritos e monte seu
                  pedido do seu jeito.
                </p>
                <Button
                  asChild
                  className="mt-8 h-12 rounded-full bg-highlight px-6 font-bold text-highlight-foreground hover:bg-highlight/90"
                >
                  <a href="#cardapio">
                    Explorar o cardápio
                    <ArrowDown aria-hidden="true" />
                  </a>
                </Button>
              </div>

              <div className="relative px-5 pb-12 sm:px-8 lg:px-0 lg:py-12 lg:pr-10">
                <div className="relative overflow-hidden rounded-[2rem] bg-secondary shadow-float">
                  <img
                    src="/images/brasa-burger.jpg"
                    alt="Smash da Casa com cheddar e cebola caramelizada"
                    fetchPriority="high"
                    decoding="async"
                    className="aspect-[4/3] h-full w-full object-cover lg:aspect-[5/4]"
                  />
                </div>
                <div className="absolute bottom-5 left-8 rounded-2xl bg-card px-5 py-4 text-card-foreground shadow-float sm:bottom-7 sm:left-12 lg:-left-5 lg:bottom-20">
                  <p className="text-[0.65rem] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                    O favorito da casa
                  </p>
                  <p className="mt-1 font-display text-xl font-semibold">Smash da Casa</p>
                </div>
              </div>
            </div>
          </section>

          <section aria-label="Como funciona" className="border-b bg-card">
            <div className="mx-auto grid max-w-7xl gap-5 px-5 py-7 sm:grid-cols-3 sm:px-8 lg:px-10">
              {[
                ["01", "Escolha", "Encontre seus favoritos no cardápio."],
                ["02", "Adicione", "Monte o carrinho com poucos toques."],
                ["03", "Revise", "Ajuste as quantidades e confira o total."],
              ].map(([number, title, description]) => (
                <div key={number} className="flex items-center gap-4">
                  <span className="font-display text-2xl italic text-primary">{number}</span>
                  <div>
                    <h2 className="text-sm font-extrabold">{title}</h2>
                    <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{description}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section id="cardapio" className="scroll-mt-24">
            <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20 lg:px-10">
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
                    Feito para você
                  </p>
                  <h2 className="mt-2 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
                    O cardápio
                  </h2>
                </div>
                <p className="text-sm text-muted-foreground">
                  {filteredProducts.length}{" "}
                  {filteredProducts.length === 1 ? "item encontrado" : "itens encontrados"}
                </p>
              </div>

              <div className="mt-8 space-y-5">
                <div className="relative max-w-xl">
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
                    className="h-13 rounded-full border-border bg-card pl-12 pr-5 shadow-sm"
                  />
                </div>

                <div className="flex flex-wrap gap-2" aria-label="Filtrar por categoria">
                  {categoryOptions.map((category) => (
                    <Button
                      key={category}
                      variant={activeCategory === category ? "default" : "outline"}
                      onClick={() => updateCategory(category)}
                      aria-pressed={activeCategory === category}
                      className="rounded-full px-4 text-xs font-bold sm:px-5"
                    >
                      {category}
                    </Button>
                  ))}
                </div>
              </div>

              {filteredProducts.length > 0 ? (
                <div className="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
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

        {itemCount > 0 ? (
          <div className="fixed inset-x-4 bottom-4 z-30 sm:hidden">
            <SheetTrigger asChild>
              <Button disabled={!hydrated} className="h-14 w-full rounded-full px-5 shadow-float">
                <ShoppingBag aria-hidden="true" />
                <span className="font-bold">Ver carrinho ({itemCount})</span>
                <span className="ml-auto font-bold">{formatPrice(cartTotal)}</span>
              </Button>
            </SheetTrigger>
          </div>
        ) : null}

        <CartSheet
          cart={cart}
          products={products}
          orders={state.orders}
          busy={busy}
          error={mutation.error?.message ?? null}
          onRetry={() => mutate({ data: { action: "init" } })}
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

import { useState } from "react";
import { Minus, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { formatPrice } from "@/lib/menu";

export interface SavedOrder {
  id: string;
  revision: number;
  total: number;
  createdAt: string;
  items: Array<{ id: string; name: string; quantity: number; unitPrice: number }>;
}

export function SavedOrderCard({
  order,
  busy,
  onEdit,
  onRemove,
}: {
  order: SavedOrder;
  busy: boolean;
  onEdit: (
    orderId: string,
    revision: number,
    items: Array<{ id: string; quantity: number }>,
  ) => Promise<void>;
  onRemove: (orderId: string, revision: number) => void;
}) {
  const [draft, setDraft] = useState<{ revision: number; items: SavedOrder["items"] } | null>(null);
  const items = draft?.items ?? order.items;
  const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const stale = draft !== null && draft.revision !== order.revision;
  function quantity(id: string, delta: number) {
    setDraft((previous) =>
      previous
        ? {
            ...previous,
            items: previous.items.map((item) =>
              item.id === id
                ? { ...item, quantity: Math.max(0, Math.min(99, item.quantity + delta)) }
                : item,
            ),
          }
        : previous,
    );
  }
  async function save() {
    if (!draft) return;
    try {
      await onEdit(
        order.id,
        draft.revision,
        draft.items.map(({ id, quantity }) => ({ id, quantity })),
      );
      setDraft(null);
    } catch {
      // The shared mutation shows the error; keep the unsaved draft for review.
    }
  }
  return (
    <li aria-label={`Pedido ${order.id.slice(0, 8)}`} className="rounded-xl border bg-card p-3">
      <p className="text-sm font-bold">
        Pedido #{order.id.slice(0, 8)} · {formatPrice(draft ? total : order.total)}
      </p>
      <p className="text-xs text-muted-foreground">
        {new Date(order.createdAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}
      </p>
      {draft ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Ajuste as quantidades. Zero remove o item. Os preços originais são mantidos.
        </p>
      ) : null}
      <ul className="mt-3 space-y-3 text-xs">
        {items.map((item) => (
          <li key={item.id}>
            <p>
              {item.quantity} × {item.name} · {formatPrice(item.unitPrice * item.quantity)}
            </p>
            {draft ? (
              <div className="mt-2 flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  disabled={busy || item.quantity === 0 || stale}
                  aria-label={`Diminuir ${item.name} no pedido`}
                  onClick={() => quantity(item.id, -1)}
                >
                  <Minus aria-hidden="true" />
                </Button>
                <span
                  className="w-6 text-center font-bold"
                  aria-label={`Quantidade de ${item.name} no pedido`}
                >
                  {item.quantity}
                </span>
                <Button
                  variant="outline"
                  size="icon"
                  disabled={busy || item.quantity === 99 || stale}
                  aria-label={`Aumentar ${item.name} no pedido`}
                  onClick={() => quantity(item.id, 1)}
                >
                  <Plus aria-hidden="true" />
                </Button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      {stale ? (
        <p role="alert" className="mt-3 text-xs">
          O pedido mudou. Cancele a edição para conferir a versão atualizada.
        </p>
      ) : null}
      {draft && total === 0 ? (
        <p className="mt-3 text-xs">Mantenha um item ou cancele a edição e remova o pedido.</p>
      ) : null}
      <div className="mt-3 grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
        {draft ? (
          <>
            <Button
              disabled={busy || stale || !items.some((item) => item.quantity > 0)}
              onClick={() => void save()}
            >
              Salvar alterações
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => setDraft(null)}>
              Cancelar edição
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                setDraft({
                  revision: order.revision,
                  items: order.items.map((item) => ({ ...item })),
                })
              }
            >
              <Pencil aria-hidden="true" />
              Editar pedido
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" disabled={busy}>
                  <Trash2 aria-hidden="true" />
                  Remover pedido
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="max-w-[calc(100%-2rem)] rounded-2xl sm:max-w-lg">
                <AlertDialogHeader>
                  <AlertDialogTitle>Remover este pedido?</AlertDialogTitle>
                  <AlertDialogDescription>
                    O pedido #{order.id.slice(0, 8)} sairá dos pedidos salvos. Isso não altera seu
                    carrinho atual e não pode ser desfeito pelo app.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Manter pedido</AlertDialogCancel>
                  <AlertDialogAction
                    disabled={busy}
                    onClick={() => onRemove(order.id, order.revision)}
                  >
                    Confirmar remoção
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        )}
      </div>
    </li>
  );
}

import { z } from "zod";
export const storefrontActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("init") }),
  z.object({
    action: z.literal("removeOrder"),
    orderId: z.uuid(),
    revision: z.number().int().nonnegative(),
  }),
  z.object({
    action: z.literal("editOrder"),
    orderId: z.uuid(),
    revision: z.number().int().nonnegative(),
    items: z
      .array(z.object({ id: z.uuid(), quantity: z.number().int().min(0).max(99) }))
      .min(1)
      .max(200)
      .refine((items) => items.some((item) => item.quantity > 0), "Mantenha pelo menos um item")
      .refine(
        (items) => new Set(items.map((item) => item.id)).size === items.length,
        "Itens repetidos",
      ),
  }),
  z
    .object({
      action: z.enum(["add", "set", "clear"]),
      revision: z.number().int().nonnegative(),
      productId: z.string().min(1).max(100).optional(),
      quantity: z.number().int().min(0).max(99).optional(),
    })
    .superRefine((data, ctx) => {
      if (data.action !== "clear" && !data.productId)
        ctx.addIssue({ code: "custom", message: "Produto obrigatório" });
      if (data.action === "set" && data.quantity === undefined)
        ctx.addIssue({ code: "custom", message: "Quantidade obrigatória" });
    }),
  z.object({
    action: z.literal("checkout"),
    cartId: z.uuid(),
    revision: z.number().int().nonnegative(),
    totalCents: z.number().int().nonnegative(),
  }),
]);
export type StorefrontAction = z.infer<typeof storefrontActionSchema>;

export const mergeCartSchema = z.object({
  batchId: z.uuid(),
  items: z
    .array(
      z.object({
        product_id: z.string().min(1).max(100),
        quantity: z.number().int().min(1).max(99),
      }),
    )
    .max(200)
    .refine(
      (items) => new Set(items.map((item) => item.product_id)).size === items.length,
      "Itens repetidos",
    ),
});

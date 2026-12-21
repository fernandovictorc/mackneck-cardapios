import { z } from "zod";
export const storefrontActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("init") }),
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

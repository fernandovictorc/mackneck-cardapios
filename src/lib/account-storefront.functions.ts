import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { mergeCartSchema, storefrontActionSchema } from "./storefront";

export const getAccountStorefront = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { readAccountStorefront } = await import("./account-storefront.server");
    return readAccountStorefront(context.supabase, context.userId);
  });
export const updateAccountStorefront = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => storefrontActionSchema.parse(data))
  .handler(async ({ context, data }) => {
    const { mutateAccountStorefront } = await import("./account-storefront.server");
    return mutateAccountStorefront(context.supabase, context.userId, data);
  });
export const mergeLocalCart = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => mergeCartSchema.parse(data))
  .handler(async ({ context, data }) => {
    const { mergeAndClaim } = await import("./account-storefront.server");
    return mergeAndClaim(context.supabase, context.userId, data.batchId, data.items);
  });

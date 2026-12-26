import { createServerFn } from "@tanstack/react-start";
import { storefrontActionSchema } from "./storefront";
export const getStorefront = createServerFn({ method: "GET" }).handler(async () => {
  const { readStorefront } = await import("./storefront.server");
  return readStorefront();
});
export const updateStorefront = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => storefrontActionSchema.parse(data))
  .handler(async ({ data }) => {
    const { mutateStorefront } = await import("./storefront.server");
    return mutateStorefront(data);
  });

export const getCatalog = createServerFn({ method: "GET" }).handler(async () => {
  const { catalog } = await import("./storefront.server");
  return catalog();
});

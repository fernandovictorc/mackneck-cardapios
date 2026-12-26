import { queryOptions } from "@tanstack/react-query";
import { getStorefront, getCatalog } from "./storefront.functions";
export const storefrontQuery = () =>
  queryOptions({ queryKey: ["storefront"], queryFn: () => getStorefront(), staleTime: 0 });

export const catalogQuery = () =>
  queryOptions({ queryKey: ["catalog"], queryFn: () => getCatalog(), staleTime: 60_000 });

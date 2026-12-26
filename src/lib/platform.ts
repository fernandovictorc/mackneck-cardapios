import { z } from "zod";
import type { Cart } from "./cart";

const storageKey = "macneck-guest-cart-v2";
const draftSchema = z.object({
  id: z.uuid(),
  cart: z.record(z.string().min(1).max(100), z.number().int().min(1).max(99)),
});
export type GuestCart = z.infer<typeof draftSchema>;
export interface NativeBridge {
  onBack?: (handler: () => boolean) => () => void;
  setStatusBar?: (theme: "light" | "dark") => Promise<void>;
}
let bridge: NativeBridge | null = null;
export function configureNativeBridge(next: NativeBridge | null) {
  bridge = next;
}
export function getPlatform(): "web" | "native" {
  if (typeof window === "undefined") return "web";
  const capacitor = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } })
    .Capacitor;
  return capacitor?.isNativePlatform?.() ? "native" : "web";
}
export function newGuestCart(cart: Cart = {}): GuestCart {
  return { id: crypto.randomUUID(), cart };
}
export function readGuestCart(): GuestCart | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(storageKey);
  if (!raw) return null;
  try {
    return draftSchema.parse(JSON.parse(raw));
  } catch {
    window.localStorage.removeItem(storageKey);
    return null;
  }
}
export function saveGuestCart(draft: GuestCart) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(storageKey, JSON.stringify(draftSchema.parse(draft)));
}
export function clearGuestCart(batchId: string) {
  if (typeof window === "undefined") return;
  if (readGuestCart()?.id === batchId) window.localStorage.removeItem(storageKey);
}
export function onPlatformResume(handler: () => void) {
  if (typeof window === "undefined") return () => {};
  const visible = () => {
    if (document.visibilityState === "visible") handler();
  };
  window.addEventListener("focus", handler);
  document.addEventListener("visibilitychange", visible);
  return () => {
    window.removeEventListener("focus", handler);
    document.removeEventListener("visibilitychange", visible);
  };
}
export function onPlatformBack(handler: () => boolean) {
  return bridge?.onBack?.(handler) ?? (() => {});
}
export async function setPlatformStatusBar(theme: "light" | "dark") {
  await bridge?.setStatusBar?.(theme);
}

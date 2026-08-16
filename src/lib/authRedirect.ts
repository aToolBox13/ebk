/**
 * Returns the OAuth / email redirect URL that works both in the browser and
 * inside a Capacitor WebView. Capacitor apps register a custom URL scheme
 * (e.g. `ykb://`) in capacitor.config; when the app runs natively the OAuth
 * provider must redirect there instead of https://... so the WebView handles
 * the callback in-app rather than bouncing to Safari.
 *
 * The `Capacitor.isNativePlatform()` check is done via window global so we do
 * not need to install `@capacitor/core` as a dependency here; the runtime
 * global is injected when the app is packaged.
 */
export function getAuthRedirectUrl(path: string = "/auth/callback"): string {
  if (typeof window === "undefined") return "";
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } })
    .Capacitor;
  const native = cap?.isNativePlatform?.() === true;
  if (native) {
    // Custom scheme registered in capacitor.config.ts (ios/android URL scheme).
    return `ykb://auth${path.startsWith("/") ? path : `/${path}`}`;
  }
  return `${window.location.origin}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Origin-only variant for flows that expect a bare origin (e.g. some providers). */
export function getAuthOrigin(): string {
  if (typeof window === "undefined") return "";
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap?.isNativePlatform?.() === true) return "ykb://auth";
  return window.location.origin;
}

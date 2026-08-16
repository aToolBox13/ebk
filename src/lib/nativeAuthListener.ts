import { supabase } from "@/integrations/supabase/client";

/**
 * Register a one-time listener for Capacitor's `appUrlOpen` event so that
 * OAuth deep links (ykb://auth/...) returning from the system browser get
 * exchanged for a Supabase session inside the native shell.
 *
 * Safe to call on web: dynamically imports @capacitor/app and no-ops when
 * running outside a native Capacitor runtime.
 */
let registered = false;

export function registerNativeAuthListener(
  onSignedIn?: () => void,
): void {
  if (registered) return;
  if (typeof window === "undefined") return;

  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
    .Capacitor;
  if (cap?.isNativePlatform?.() !== true) return;

  registered = true;

  void import("@capacitor/app")
    .then(({ App }) => {
      App.addListener("appUrlOpen", async ({ url }) => {
        if (!url || !url.startsWith("ykb://auth")) return;
        try {
          // PKCE flow: exchange the ?code=... in the URL for a session.
          const hasCode = /[?&]code=/.test(url);
          if (hasCode) {
            const { error } = await supabase.auth.exchangeCodeForSession(url);
            if (error) {
              console.error("OAuth session exchange failed:", error);
              return;
            }
          } else {
            // Implicit / recovery flow fallback: tokens in the URL fragment.
            const hashIdx = url.indexOf("#");
            if (hashIdx >= 0) {
              const params = new URLSearchParams(url.slice(hashIdx + 1));
              const access_token = params.get("access_token");
              const refresh_token = params.get("refresh_token");
              if (access_token && refresh_token) {
                const { error } = await supabase.auth.setSession({
                  access_token,
                  refresh_token,
                });
                if (error) {
                  console.error("OAuth setSession failed:", error);
                  return;
                }
              }
            }
          }
          onSignedIn?.();
        } catch (err) {
          console.error("appUrlOpen handler error:", err);
        }
      });
    })
    .catch((err) => {
      console.error("Failed to load @capacitor/app:", err);
    });
}

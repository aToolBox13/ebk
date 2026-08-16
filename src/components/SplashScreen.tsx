import { useEffect, useState } from "react";
import { YkbLogo } from "@/components/YkbLogo";

/**
 * Brief in-app splash that plays a subtle logo flash before handing off to
 * the app content. Respects `prefers-reduced-motion` by skipping straight to
 * the static logo. Calls `onDone` after the animation (or immediately if
 * reduced motion is enabled).
 */
export function SplashScreen({ onDone, minDurationMs = 1200 }: { onDone: () => void; minDurationMs?: number }) {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(onDone, reduced ? 250 : minDurationMs);
    return () => window.clearTimeout(t);
  }, [onDone, reduced, minDurationMs]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-background"
      style={{
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      {reduced ? (
        <YkbLogo className="h-24 w-auto" />
      ) : (
        <div className="relative flex items-center justify-center">
          <div
            aria-hidden
            className="absolute h-56 w-56 rounded-full bg-primary/20 blur-3xl animate-pulse"
          />
          <YkbLogo className="relative h-24 w-auto animate-[fade-in_0.6s_ease-out]" />
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from "react";
import { DotLottieReact } from "@lottiefiles/dotlottie-react";
import splashAnimUrl from "@/assets/ykb-splash.lottie?url";

export function SplashScreen({ onDone, minDurationMs = 1800 }: { onDone: () => void; minDurationMs?: number }) {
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
        <div aria-hidden className="h-56 w-56 rounded-full bg-primary/10" />
      ) : (
        <DotLottieReact
          src={splashAnimUrl}
          autoplay
          loop={false}
          style={{ width: 280, height: 280 }}
        />
      )}
    </div>
  );
}
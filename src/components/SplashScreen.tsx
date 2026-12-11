import { useEffect, useRef, useState } from "react";
import { DotLottieReact, setWasmUrl } from "@lottiefiles/dotlottie-react";
import splashAnimUrl from "@/assets/ykb-splash.lottie?url";
import dotLottieWasmUrl from "@lottiefiles/dotlottie-web/dotlottie-player.wasm?url";

// By default the player downloads its engine (a .wasm file) from a CDN every
// time the app starts. That download is what made the animation start late and
// stutter. Serving it from inside the app removes the wait and works offline.
setWasmUrl(dotLottieWasmUrl);

/**
 * Loading splash. The animation LOOPS until the app is ready, then calls
 * `onDone`. It always shows for at least `minDurationMs` so it never flashes.
 * With reduced motion enabled it shows a still circle instead.
 */
export function SplashScreen({
  ready,
  onDone,
  minDurationMs = 1500,
}: {
  ready: boolean;
  onDone: () => void;
  minDurationMs?: number;
}) {
  const [reduced, setReduced] = useState(false);
  const [minElapsed, setMinElapsed] = useState(false);
  const doneRef = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setMinElapsed(true), reduced ? 250 : minDurationMs);
    return () => window.clearTimeout(t);
  }, [reduced, minDurationMs]);

  useEffect(() => {
    if (ready && minElapsed && !doneRef.current) {
      doneRef.current = true;
      onDoneRef.current();
    }
  }, [ready, minElapsed]);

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
          loop
          style={{ width: 280, height: 280 }}
        />
      )}
    </div>
  );
}

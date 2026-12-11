import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SplashScreen } from "@/components/SplashScreen";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "EBK · Fantasy Stock Trading" },
      { name: "description", content: "Buy and sell NBA players like stocks. Climb the leaderboard." },
    ],
  }),
  component: IndexRedirect,
});

function IndexRedirect() {
  const navigate = useNavigate();
  const { queryClient } = Route.useRouteContext();
  const [target, setTarget] = useState<"/dashboard" | "/auth" | null>(null);
  const [ready, setReady] = useState(false);
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      const session = data.session;

      if (session) {
        // Load the dashboard's data while the splash is still looping, so the
        // dashboard appears fully filled in instead of as empty skeletons.
        // Capped at 4 seconds so a slow network can never trap you here.
        const uid = session.user.id;
        await Promise.race([
          Promise.allSettled([
            queryClient.prefetchQuery({
              queryKey: ["profile", uid],
              queryFn: async () => {
                const { data: profile, error } = await supabase
                  .from("profiles").select("*").eq("id", uid).maybeSingle();
                if (error || !profile) throw error ?? new Error("no profile yet");
                return profile;
              },
            }),
            queryClient.prefetchQuery({
              queryKey: ["portfolio", uid],
              queryFn: async () => {
                const { data: rows, error } = await supabase
                  .from("portfolios").select("*, players(*)").eq("user_id", uid);
                if (error) throw error;
                return rows;
              },
            }),
          ]),
          new Promise((resolve) => setTimeout(resolve, 4000)),
        ]);
      }

      if (cancelled) return;
      setTarget(session ? "/dashboard" : "/auth");
      setReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [queryClient]);

  useEffect(() => {
    if (splashDone && target) navigate({ to: target, replace: true });
  }, [splashDone, target, navigate]);

  return <SplashScreen ready={ready} onDone={() => setSplashDone(true)} />;
}

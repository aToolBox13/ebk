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
  const [target, setTarget] = useState<"/dashboard" | "/auth" | null>(null);
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      setTarget(data.session ? "/dashboard" : "/auth");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (splashDone && target) navigate({ to: target, replace: true });
  }, [splashDone, target, navigate]);

  return <SplashScreen onDone={() => setSplashDone(true)} />;
}

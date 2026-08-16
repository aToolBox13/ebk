import { Link, useRouterState } from "@tanstack/react-router";
import { Home, TrendingUp, Trophy, User } from "lucide-react";

const tabs = [
  { to: "/dashboard", label: "Home", icon: Home },
  { to: "/marketplace", label: "Market", icon: TrendingUp },
  { to: "/leaderboards", label: "Leagues", icon: Trophy },
  { to: "/account", label: "You", icon: User },
] as const;

export function BottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-background/80 backdrop-blur-xl">
      <div className="mx-auto max-w-2xl grid grid-cols-4 px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {tabs.map((t) => {
          const active = pathname.startsWith(t.to);
          const Icon = t.icon;
          return (
            <Link
              key={t.to}
              to={t.to}
              className={`flex flex-col items-center gap-1 py-2 rounded-xl transition ${
                active ? "text-primary" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="size-5" strokeWidth={active ? 2.5 : 1.8} />
              <span className="text-[10px] font-medium tracking-wide uppercase">{t.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Capacitor } from "@capacitor/core";
import { YkbLogo } from "@/components/YkbLogo";
import { SideAds } from "@/components/SideAds";
export function AppShell({ children, title, action }: { children: ReactNode; title?: string; action?: ReactNode }) {
  const headerHeight = Capacitor.isNativePlatform() ? "h-20" : "h-28";
  return (
    <div className="min-h-screen pb-28">
      <SideAds />
      {title !== undefined && (
        <header className="sticky top-[env(safe-area-inset-top)] z-30 bg-background border-b border-border overflow-visible">
          <div className={`mx-auto max-w-2xl grid grid-cols-3 items-center px-4 ${headerHeight} overflow-visible`}>
            <div className="justify-self-start" />
            <Link to="/dashboard" className="justify-self-center flex items-center">
              <YkbLogo className="h-20" />
            </Link>
            <div className="justify-self-end">{action}</div>
          </div>
        </header>
      )}
      <main className="mx-auto max-w-2xl px-4 pt-6 pb-4">{children}</main>




</div>
  );
}
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { YkbLogo } from "@/components/YkbLogo";
export function AppShell({ children, title, action }: { children: ReactNode; title?: string; action?: ReactNode }) {
  return (
    <div className="min-h-screen pb-28">
      {title !== undefined && (
        <header className="sticky top-0 z-30 backdrop-blur-xl bg-background/70 border-b border-border overflow-visible">
          <div className="mx-auto max-w-2xl grid grid-cols-3 items-center px-4 h-20 overflow-visible">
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
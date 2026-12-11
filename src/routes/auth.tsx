import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { YkbLogo } from "@/components/YkbLogo";
import { PasswordInput } from "@/components/PasswordInput";
import { getAuthRedirectUrl } from "@/lib/authRedirect";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Sign in · EBK" }] }),
  component: AuthPage,
});

function AuthPage() {
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        if (!username.trim()) throw new Error("Pick a username");
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { username: username.trim() },
            emailRedirectTo: getAuthRedirectUrl("/auth/callback"),
          },
        });
        if (error) throw error;
        // Tell the app to show the how-it-works tutorial (new accounts only).
        try { localStorage.setItem("ebk_show_tutorial", "1"); } catch { /* ignore */ }
        toast.success("Welcome to EBK!");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      navigate({ to: "/dashboard", replace: true });
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col px-6 py-8 max-w-md mx-auto w-full">
      <div className="mb-10 text-center pt-6">
        <YkbLogo className="h-20 mb-10 mx-auto" />
        <h1 className="text-2xl font-bold">

          {mode === "signup" ? "Create your account." : "Welcome back."}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          {mode === "signup"
            ? "Start trading with $10,000 in virtual cash."
            : "Sign in to keep trading."}
        </p>
      </div>

      {/* Choice chips */}
      <div className="inline-flex p-1 rounded-full glass mb-8 mx-auto">
        {(["signup", "login"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`px-6 py-2 text-sm font-semibold rounded-full transition-all ${
              mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            {m === "signup" ? "Sign up" : "Log in"}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div
          className={`grid transition-all duration-300 ${
            mode === "signup" ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
          }`}
        >
          <div className="overflow-hidden">
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              autoComplete="username"
              className="w-full rounded-xl bg-surface border border-border px-4 py-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary mb-3"
            />
          </div>
        </div>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          autoComplete="email"
          className="w-full rounded-xl bg-surface border border-border px-4 py-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <PasswordInput
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
        />

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-primary py-3.5 font-semibold text-primary-foreground gold-glow transition active:scale-[0.98] disabled:opacity-60 mt-2"
        >
          {busy ? "…" : mode === "signup" ? "Create account" : "Log in"}
        </button>
      </form>

      <p className="mt-8 text-center text-[11px] text-muted-foreground leading-relaxed">
        By continuing, you agree to our{" "}
        <Link to="/terms" className="underline hover:text-foreground">Terms of Service</Link>{" "}
        and{" "}
        <Link to="/privacy" className="underline hover:text-foreground">Privacy Policy</Link>.
        <br />
        EBK is a fantasy simulation. No real money. Not affiliated with the NBA or NBPA.
      </p>
    </div>
  );
}

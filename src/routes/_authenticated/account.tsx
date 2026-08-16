import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Pencil, X, Sparkles, Gift, GraduationCap, ChevronRight, ShieldCheck, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { formatCurrency } from "@/lib/format";
import { claimWeeklyAllowance } from "@/lib/api";
import { GOOD_TITLES, BAD_TITLES, type TitleDef } from "@/lib/titles";
import { LESSONS, LESSON_REWARD } from "@/lib/lessons";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [{ title: "Account · EBK" }] }),
  component: Account,
});

type EditMode = null | "username" | "email" | "password";

function Account() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [edit, setEdit] = useState<EditMode>(null);
  const [val, setVal] = useState("");
  const [val2, setVal2] = useState("");
  const [busy, setBusy] = useState(false);
  const [titlePicker, setTitlePicker] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleteText, setDeleteText] = useState("");

  const profileQ = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => (await supabase.from("profiles").select("*").eq("id", user!.id).single()).data,
  });

  const txQ = useQuery({
    queryKey: ["tx", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("transaction_history")
        .select("*, players(name)")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(30);
      return data;
    },
  });

  // Peak / Worst P&L reflect total P&L (realized + unrealized) high/low watermarks.
  const profile = profileQ.data;
  const peak = Number((profile as { peak_realized_pnl?: number } | undefined)?.peak_realized_pnl ?? 0);
  const worst = Number((profile as { worst_realized_pnl?: number } | undefined)?.worst_realized_pnl ?? 0);
  const activeTitle = profile?.active_title ?? "Uncle Drew";

  // Compute live unrealized + realized P&L so peak/worst update instantly as the market moves.
  const portfolioQ = useQuery({
    queryKey: ["account-portfolio", user?.id],
    enabled: !!user,
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
    queryFn: async () => (
      await supabase
        .from("portfolios")
        .select("shares_owned, average_buy_price, players(price)")
        .eq("user_id", user!.id)
    ).data,
  });

  const currentPnL = (() => {
    const realized = Number((profile as { realized_pnl?: number } | undefined)?.realized_pnl ?? 0);
    let unrealized = 0;
    for (const row of portfolioQ.data ?? []) {
      const price = Number((row as { players?: { price?: number } }).players?.price ?? 0);
      unrealized += (price - Number(row.average_buy_price)) * Number(row.shares_owned);
    }
    return realized + unrealized;
  })();

  useEffect(() => {
    if (!user || !profile) return;
    const newPeak = Math.max(peak, currentPnL);
    const newWorst = Math.min(worst, currentPnL);
    if (newPeak !== peak || newWorst !== worst) {
      supabase
        .from("profiles")
        .update({ peak_realized_pnl: newPeak, worst_realized_pnl: newWorst })
        .eq("id", user.id)
        .then(() => qc.invalidateQueries({ queryKey: ["profile", user.id] }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPnL, user?.id, profile?.id]);

  const lastClaim = profile?.last_allowance_at ? new Date(profile.last_allowance_at) : null;
  const nextClaimAt = lastClaim ? new Date(lastClaim.getTime() + 7 * 24 * 3600 * 1000) : null;
  const canClaim = !nextClaimAt || nextClaimAt <= new Date();

  async function handleSignOut() {
    await supabase.auth.signOut();
    toast.success("Signed out");
    navigate({ to: "/auth", replace: true });
  }

  async function handleDeleteAccount() {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("delete_my_account" as never);
      if (error) throw error;
      if (!(data as { ok?: boolean })?.ok) throw new Error("Deletion failed");
      await supabase.auth.signOut();
      toast.success("Account deleted");
      navigate({ to: "/auth", replace: true });
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
    }
  }

  function open(mode: EditMode) {
    setEdit(mode);
    setVal("");
    setVal2("");
  }

  async function claimAllowance() {
    try {
      const res = await claimWeeklyAllowance();
      if (res.ok) toast.success(`+${formatCurrency(10)} Draft Bucks!`);
      else toast.info("Come back in a few days to claim your next allowance.");
      qc.invalidateQueries({ queryKey: ["profile"] });
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function pickTitle(t: TitleDef) {
    if (!user) return;
    await supabase.from("profiles").update({ active_title: t.name }).eq("id", user.id);
    toast.success(`Title set: ${t.name}`);
    setTitlePicker(false);
    qc.invalidateQueries({ queryKey: ["profile"] });
  }

  async function submit() {
    if (!user) return;
    setBusy(true);
    try {
      if (edit === "username") {
        if (!val.trim()) throw new Error("Username required");
        const { error } = await supabase.from("profiles").update({ username: val.trim() }).eq("id", user.id);
        if (error) throw error;
        toast.success("Username updated");
        qc.invalidateQueries({ queryKey: ["profile"] });
      } else if (edit === "email") {
        if (!val.trim()) throw new Error("Email required");
        const { error } = await supabase.auth.updateUser({ email: val.trim() });
        if (error) throw error;
        toast.success("Check your new email to confirm the change");
      } else if (edit === "password") {
        if (val.length < 6) throw new Error("Min 6 characters");
        if (val !== val2) throw new Error("Passwords don't match");
        const { error } = await supabase.auth.updateUser({ password: val });
        if (error) throw error;
        toast.success("Password updated");
      }
      setEdit(null);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell title="Account">
      <div className="glass rounded-3xl p-6 mb-6 text-center">
        <div className="size-16 mx-auto rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-xl">
          {profile?.username?.slice(0, 2).toUpperCase() ?? "YB"}
        </div>
        <div className="mt-3 font-semibold text-lg">{profile?.username ?? "—"}</div>
        <button
          onClick={() => setTitlePicker(true)}
          className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-primary/15 text-primary text-[11px] font-bold uppercase tracking-widest px-3 py-1 hover:bg-primary/25 transition"
        >
          <Sparkles className="size-3" /> {activeTitle}
        </button>
        <div className="text-xs text-muted-foreground mt-2">{user?.email}</div>
        <div className="mt-4 text-sm text-muted-foreground">Buying power</div>
        <div className="text-2xl font-bold num">{formatCurrency(profile?.balance ?? 0)}</div>
        <div className="mt-2 flex justify-center gap-4 text-xs">
          <div>
            <div className="text-muted-foreground uppercase tracking-widest">Peak P&amp;L</div>
            <div className="font-semibold num ticker-up">{formatCurrency(peak)}</div>
          </div>
          <div>
            <div className="text-muted-foreground uppercase tracking-widest">Worst P&amp;L</div>
            <div className="font-semibold num ticker-down">{formatCurrency(worst)}</div>
          </div>
        </div>
      </div>

      {/* Draft Bucks weekly allowance */}
      <button
        onClick={claimAllowance}
        disabled={!canClaim}
        className={`w-full glass rounded-2xl p-4 mb-6 flex items-center gap-4 text-left transition ${canClaim ? "hover:bg-surface-2 border border-primary/40" : "opacity-70"}`}
      >
        <div className="size-12 rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
          <Gift className="size-6" />
        </div>
        <div className="flex-1">
          <div className="font-semibold">Weekly EBK-Bucks</div>
          <div className="text-xs text-muted-foreground">
            {canClaim
              ? "Claim +$10 for showing up this week"
              : `Next claim ${nextClaimAt!.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`}
          </div>
        </div>
        <div className={`text-lg font-bold num ${canClaim ? "text-primary" : "text-muted-foreground"}`}>
          +$10
        </div>
      </button>
      {/* Financial literacy — Lessons entry point */}
      <button
        onClick={() => navigate({ to: "/lessons" })}
        className="w-full glass rounded-2xl p-4 mb-6 flex items-center gap-4 text-left hover:bg-surface-2 transition"
      >
        <div className="size-12 rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
          <GraduationCap className="size-6" />
        </div>
        <div className="flex-1">
          <div className="font-semibold">Financial Literacy</div>
          <div className="text-xs text-muted-foreground">
            {LESSONS.length} interactive lessons · earn {formatCurrency(LESSON_REWARD)} each
          </div>
        </div>
        <ChevronRight className="size-5 text-muted-foreground" />
      </button>

      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Account settings</h3>
      <div className="glass rounded-2xl mb-6 divide-y divide-border">
        <Row label="Username" value={profile?.username ?? "—"} onClick={() => open("username")} />
        
        <Row label="Email" value={user?.email ?? "—"} onClick={() => open("email")} />
        <Row label="Password" value="••••••••" onClick={() => open("password")} />
      </div>

      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Legal</h3>
      <button
        onClick={() => navigate({ to: "/privacy" })}
        className="w-full glass rounded-2xl p-4 mb-6 flex items-center gap-4 text-left hover:bg-surface-2 transition"
      >
        <div className="size-11 rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
          <ShieldCheck className="size-5" />
        </div>
        <div className="flex-1">
          <div className="font-semibold">Privacy Policy</div>
          <div className="text-xs text-muted-foreground">How we collect, use, and protect your data</div>
        </div>
        <ChevronRight className="size-5 text-muted-foreground" />
      </button>
      <button
        onClick={() => navigate({ to: "/terms" })}
        className="w-full glass rounded-2xl p-4 mb-6 flex items-center gap-4 text-left hover:bg-surface-2 transition"
      >
        <div className="size-11 rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
          <ShieldCheck className="size-5" />
        </div>
        <div className="flex-1">
          <div className="font-semibold">Terms of Service</div>
          <div className="text-xs text-muted-foreground">Rules for using EBK, simulation & NBA disclaimers</div>
        </div>
        <ChevronRight className="size-5 text-muted-foreground" />
      </button>


      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Recent trades</h3>
      <div className="space-y-2 mb-6">
        {txQ.data?.length === 0 && <div className="text-sm text-muted-foreground">No trades yet.</div>}
        {txQ.data?.map((t) => (
          <div key={t.id} className="glass rounded-2xl p-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-sm">
                  <span className={t.type === "BUY" ? "ticker-up" : "ticker-down"}>{t.type}</span>{" "}
                  {(t as { players?: { name?: string } }).players?.name ?? "—"}
                </div>
                <div className="text-xs text-muted-foreground">
                  {t.shares} sh · {formatCurrency(t.price_per_share)} · {new Date(t.created_at).toLocaleDateString()}
                </div>
              </div>
              <div className="font-semibold num text-sm">{formatCurrency(t.total_cost)}</div>
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={handleSignOut}
        className="w-full rounded-2xl glass border border-destructive/40 text-destructive py-3.5 font-semibold"
      >
        Sign Out
      </button>

      <button
        onClick={() => { setDeleteConfirm(true); setDeleteText(""); }}
        className="mt-3 w-full rounded-2xl border border-destructive bg-destructive/10 text-destructive py-3.5 font-semibold flex items-center justify-center gap-2"
      >
        <Trash2 className="size-4" /> Delete Account
      </button>
      <p className="text-[10px] text-muted-foreground mt-2 text-center px-4">
        Permanently removes your profile, portfolio, trades, and league memberships. This cannot be undone.
      </p>

      {deleteConfirm && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          style={{ paddingTop: "max(1rem, env(safe-area-inset-top))", paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
          onClick={() => !busy && setDeleteConfirm(false)}
        >
          <div className="glass rounded-3xl p-6 max-w-md w-full border border-destructive/40 max-h-[90dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 mb-2">
              <Trash2 className="size-5 text-destructive" />
              <h3 className="text-lg font-bold">Delete account?</h3>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              This permanently wipes your profile, holdings, trades, lessons, and league messages. Your login will be removed. Type <span className="font-mono font-bold text-foreground">DELETE</span> to confirm.
            </p>
            <input
              autoFocus
              value={deleteText}
              onChange={(e) => setDeleteText(e.target.value)}
              placeholder="DELETE"
              className="w-full rounded-xl bg-surface border border-border px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-destructive font-mono"
            />
            <div className="flex gap-2 mt-4">
              <button
                onClick={() => setDeleteConfirm(false)}
                disabled={busy}
                className="flex-1 rounded-xl glass py-3 font-semibold text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={busy || deleteText !== "DELETE"}
                className="flex-1 rounded-xl bg-destructive text-destructive-foreground py-3 font-semibold text-sm disabled:opacity-40"
              >
                {busy ? "Deleting…" : "Delete forever"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Title picker */}
      {titlePicker && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" style={{ paddingTop: "max(1rem, env(safe-area-inset-top))", paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }} onClick={() => setTitlePicker(false)}>
          <div className="glass rounded-3xl p-6 max-w-md w-full max-h-[80dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-bold">Custom Titles</h3>
              <button onClick={() => setTitlePicker(false)}><X className="size-4" /></button>
            </div>
            <p className="text-xs text-muted-foreground mb-4">Pick any nickname — wear whatever fits your style.</p>

            <div className="text-[10px] uppercase tracking-widest font-bold text-primary mb-2">Winner's Circle</div>
            <div className="space-y-1.5 mb-5">
              {GOOD_TITLES.map((t) => (
                <TitleRow key={t.name} title={t} isActive={t.name === activeTitle} onPick={() => pickTitle(t)} />
              ))}
            </div>

            <div className="text-[10px] uppercase tracking-widest font-bold text-destructive mb-2">Cold Bench</div>
            <div className="space-y-1.5">
              {BAD_TITLES.map((t) => (
                <TitleRow key={t.name} title={t} isActive={t.name === activeTitle} onPick={() => pickTitle(t)} />
              ))}
            </div>
          </div>
        </div>
      )}

      {edit && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          style={{ paddingTop: "max(1rem, env(safe-area-inset-top))", paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
          onClick={() => !busy && setEdit(null)}
        >
          <div className="glass rounded-3xl p-6 max-w-md w-full max-h-[90dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold capitalize">Change {edit}</h3>
              <button onClick={() => setEdit(null)} disabled={busy} className="text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            </div>
            <input
              autoFocus
              type={edit === "password" ? "password" : edit === "email" ? "email" : "text"}
              value={val}
              onChange={(e) => setVal(e.target.value)}
              placeholder={edit === "username" ? "New username" : edit === "email" ? "new@email.com" : "New password"}
              className="w-full rounded-xl bg-surface border border-border px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {edit === "password" && (
              <input
                type="password"
                value={val2}
                onChange={(e) => setVal2(e.target.value)}
                placeholder="Confirm new password"
                className="mt-2 w-full rounded-xl bg-surface border border-border px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            )}
            {edit === "email" && (
              <p className="text-xs text-muted-foreground mt-2">You'll need to confirm via the new address.</p>
            )}
            <button
              onClick={submit}
              disabled={busy}
              className="mt-5 w-full rounded-xl bg-primary text-primary-foreground py-3 font-semibold disabled:opacity-50"
            >
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function Row({ label, value, onClick }: { label: string; value: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full flex items-center justify-between px-4 py-3.5 text-left hover:bg-surface-2/40 transition first:rounded-t-2xl last:rounded-b-2xl">
      <div className="min-w-0 flex-1">
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</div>
        <div className="text-sm font-medium truncate">{value}</div>
      </div>
      <Pencil className="size-4 text-muted-foreground shrink-0 ml-2" />
    </button>
  );
}

function TitleRow({
  title,
  isActive,
  onPick,
}: {
  title: TitleDef;
  isActive: boolean;
  onPick: () => void;
}) {
  return (
    <button
      onClick={onPick}
      className={`w-full text-left rounded-2xl p-3 border transition ${
        isActive
          ? "border-primary bg-primary/10"
          : "border-border hover:bg-surface-2 bg-surface/50"
      }`}
    >
      <div className="flex items-center gap-2">
        <span
          className="text-base tracking-tight"
          style={{ fontFamily: '"Bebas Neue", "Oswald", "Impact", sans-serif', letterSpacing: "0.04em" }}
        >
          {title.name.toUpperCase()}
        </span>
        {isActive && <span className="text-[9px] font-bold uppercase tracking-widest text-primary">Equipped</span>}
      </div>
      <div className="text-xs text-muted-foreground truncate mt-0.5">{title.flavor}</div>
    </button>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, LogIn, Users, Crown, ArrowRight, X } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { formatCurrency } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/leaderboards")({
  head: () => ({ meta: [{ title: "Leaderboards · EBK" }] }),
  component: Leaderboards,
});

function genCode() {
  // Exclude ambiguous characters (0/O, 1/I, L, S/5) to avoid user confusion.
  const alphabet = "ABCDEFGHJKMNPQRTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

function Leaderboards() {
  const [tab, setTab] = useState<"global" | "leagues">("global");
  const [dialog, setDialog] = useState<"create" | "join" | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const { user } = useAuth();
  const qc = useQueryClient();

  const globalQ = useQuery({
    queryKey: ["leaderboard-global"],
    refetchInterval: 15_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_leaderboard");
      if (error) throw error;
      return (data ?? []) as Array<{ id: string; username: string; balance: number; holdings: number; net_worth: number }>;
    },
  });

  const myLeaguesQ = useQuery({
    queryKey: ["my-leagues", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("league_members")
        .select("league_id, leagues(*)")
        .eq("user_id", user!.id);
      return (data ?? []).map((d) => d.leagues).filter(Boolean);
    },
  });

  async function submitCreate() {
    if (!name.trim() || !user) return;
    setBusy(true);
    try {
      const c = genCode();
      const { data, error } = await supabase
        .from("leagues")
        .insert({ name: name.trim(), code: c, creator_id: user.id })
        .select()
        .single();
      if (error) throw error;
      await supabase.from("league_members").insert({ league_id: data.id, user_id: user.id });
      toast.success(`League created! Code: ${c}`);
      qc.invalidateQueries({ queryKey: ["my-leagues"] });
      setDialog(null); setName("");
    } catch (e) {
      toast.error((e as Error).message);
    } finally { setBusy(false); }
  }

  async function submitJoin() {
    const c = code.trim().toUpperCase();
    if (!c || !user) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("join_league_by_code", { p_code: c });
      if (error) throw error;
      const res = data as { ok: boolean; reason?: string; name?: string };
      if (!res?.ok) throw new Error(res?.reason === "not_found" ? "League not found" : "Could not join league");
      toast.success(`Joined ${res.name ?? "league"}`);
      qc.invalidateQueries({ queryKey: ["my-leagues"] });
      setDialog(null); setCode("");
    } catch (e) {
      toast.error((e as Error).message);
    } finally { setBusy(false); }
  }


  return (
    <AppShell title="Leagues">
      <div className="inline-flex p-1 rounded-full glass mb-6 w-full">
        {(["global", "leagues"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-2 rounded-full text-sm font-semibold transition ${
              tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            {t === "global" ? "Global" : "Friends"}
          </button>
        ))}
      </div>

      {tab === "global" && (
        <div className="space-y-2">
          {globalQ.isLoading && <div className="text-sm text-muted-foreground">Loading…</div>}
          {globalQ.data?.map((r, i) => (
            <div
              key={r.id}
              className={`flex items-center gap-3 rounded-2xl px-4 py-3 ${
                r.id === user?.id ? "bg-gold-soft border border-primary" : "glass"
              }`}
            >
              <div className={`size-8 rounded-full flex items-center justify-center font-bold text-sm ${
                i === 0 ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
              }`}>
                {i === 0 ? <Crown className="size-4" /> : i + 1}
              </div>
              <div className="flex-1 font-medium">{r.username}</div>
              <div className="font-semibold num">{formatCurrency(r.net_worth)}</div>
            </div>
          ))}
        </div>
      )}

      {tab === "leagues" && (
        <div>
          <div className="grid grid-cols-2 gap-3 mb-6">
            <button
              onClick={() => setDialog("create")}
              className="rounded-2xl bg-primary text-primary-foreground py-4 font-semibold flex flex-col items-center gap-1 gold-glow active:scale-[0.98]"
            >
              <Plus className="size-5" />
              Create
            </button>
            <button
              onClick={() => setDialog("join")}
              className="rounded-2xl glass py-4 font-semibold flex flex-col items-center gap-1 active:scale-[0.98]"
            >
              <LogIn className="size-5 text-primary" />
              Join
            </button>
          </div>


          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Your Leagues</h3>
          {myLeaguesQ.data?.length === 0 && (
            <div className="text-center py-12 text-sm text-muted-foreground">
              <Users className="size-8 mx-auto mb-2 opacity-50" />
              No leagues yet. Create one or join a friend's.
            </div>
          )}
          <div className="space-y-2">
            {myLeaguesQ.data?.map((l) => (
              <LeagueCard key={l.id} league={l} userId={user?.id} />
            ))}
          </div>
        </div>
      )}

      {dialog && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          style={{ paddingTop: "max(1rem, env(safe-area-inset-top))", paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
          onClick={() => !busy && setDialog(null)}
        >
          <div className="glass rounded-3xl p-6 max-w-md w-full max-h-[90dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">{dialog === "create" ? "Create a league" : "Join a league"}</h3>
              <button onClick={() => setDialog(null)} disabled={busy} className="text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            </div>
            {dialog === "create" ? (
              <>
                <label className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">League name</label>
                <input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="The Locker Room"
                  className="mt-2 w-full rounded-xl bg-surface border border-border px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  onKeyDown={(e) => e.key === "Enter" && submitCreate()}
                />
                <button
                  onClick={submitCreate}
                  disabled={busy || !name.trim()}
                  className="mt-5 w-full rounded-xl bg-primary text-primary-foreground py-3 font-semibold disabled:opacity-50"
                >
                  {busy ? "Creating…" : "Create league"}
                </button>
              </>
            ) : (
              <>
                <label className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Invite code</label>
                <input
                  autoFocus
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="ABC123"
                  maxLength={8}
                  className="mt-2 w-full rounded-xl bg-surface border border-border px-4 py-3 text-sm font-mono tracking-widest text-center focus:outline-none focus:ring-2 focus:ring-primary"
                  onKeyDown={(e) => e.key === "Enter" && submitJoin()}
                />
                <button
                  onClick={submitJoin}
                  disabled={busy || !code.trim()}
                  className="mt-5 w-full rounded-xl bg-primary text-primary-foreground py-3 font-semibold disabled:opacity-50"
                >
                  {busy ? "Joining…" : "Join league"}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}


function LeagueCard({ league, userId }: { league: { id: string; name: string; code: string }; userId?: string }) {
  const [open, setOpen] = useState(false);
  const membersQ = useQuery({
    queryKey: ["league-members", league.id, open],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_league_leaderboard", { p_league_id: league.id });
      if (error) throw error;
      return (data ?? []) as { id: string; username: string; net_worth: number }[];
    },
  });

  return (
    <div className="glass rounded-2xl overflow-hidden">
      <div className="w-full flex items-center justify-between p-4">
        <div className="text-left">
          <div className="font-semibold">{league.name}</div>
          <div className="text-xs text-muted-foreground font-mono">Code: {league.code}</div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => setOpen(!open)} className="text-xs text-muted-foreground font-semibold">{open ? "Hide" : "Preview"}</button>
          <Link to="/league/$id" params={{ id: league.id }} className="text-xs text-primary font-semibold flex items-center gap-1">
            View <ArrowRight className="size-3" />
          </Link>
        </div>
      </div>
      {open && (
        <div className="px-4 pb-4 space-y-2">
          {membersQ.data?.map((m, i) => (
            <div
              key={m.id}
              className={`flex items-center justify-between rounded-xl px-3 py-2 ${
                m.id === userId ? "bg-gold-soft" : "bg-surface-2/50"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground w-5">{i + 1}</span>
                <span className="font-medium text-sm">{m.username}</span>
              </div>
              <span className="font-semibold text-sm num">{formatCurrency(m.net_worth)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

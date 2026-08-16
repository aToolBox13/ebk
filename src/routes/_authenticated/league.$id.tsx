import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Crown, TrendingUp, TrendingDown, Users,
  Copy, Check, Image as ImageIcon, ArrowUpRight, ArrowDownRight, Flame, Skull, Trash2,
} from "lucide-react";
import { useNavigate } from "@tanstack/react-router";


import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { FullPageLoader } from "@/components/Loading";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { formatCurrency } from "@/lib/format";
import { PlayerJersey } from "@/components/PlayerJersey";

export const Route = createFileRoute("/_authenticated/league/$id")({
  head: () => ({ meta: [{ title: "League · EBK" }] }),
  component: LeagueDetail,
});

type ActivityRow = {
  id: string;
  user_id: string;
  type: "BUY" | "SELL";
  shares: number;
  price_per_share: number;
  total_cost: number;
  created_at: string;
  players: { name: string; ticker: string | null } | null;
  profiles: { username: string } | null;
};

function LeagueDetail() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [confirmAction, setConfirmAction] = useState<null | "delete" | "leave">(null);

  // --- League core ---
  const leagueQ = useQuery({
    queryKey: ["league", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("leagues").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data as { id: string; name: string; code: string; banner_url: string | null; creator_id: string };
    },
  });

  const standingsQ = useQuery({
    queryKey: ["league-standings", id],
    queryFn: async () => {
      const { data: members } = await supabase
        .from("league_members")
        .select("user_id, joined_at, profiles(id, username, balance)")
        .eq("league_id", id);

      const userIds = (members ?? []).map((m) => m.user_id);
      if (!userIds.length) return [];

      const { data: ports } = await supabase
        .from("portfolios")
        .select("user_id, shares_owned, average_buy_price, players(id, name, price, change_percentage)")
        .in("user_id", userIds);

      const { data: txns } = await supabase
        .from("transaction_history")
        .select("user_id, type, total_cost, price_per_share, shares, created_at, players(name)")
        .in("user_id", userIds)
        .order("created_at", { ascending: false })
        .limit(500);

      const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

      return (members ?? [])
        .map((m) => {
          const p = m.profiles;
          if (!p) return null;
          const myPorts = (ports ?? []).filter((x) => x.user_id === p.id);
          const holdings = myPorts.reduce(
            (s, x) => s + x.shares_owned * (x.players?.price ?? 0),
            0,
          );
          const costBasis = myPorts.reduce(
            (s, x) => s + x.shares_owned * Number(x.average_buy_price ?? 0),
            0,
          );
          const unrealized = holdings - costBasis;
          const myTxns = (txns ?? []).filter((t) => t.user_id === p.id);
          const weekTxns = myTxns.filter((t) => new Date(t.created_at).getTime() > weekAgo);
          // Realized P/L this week = sum of SELL totals minus buy basis at sell time (rough)
          const realizedWeek = weekTxns.reduce((s, t) => {
            return s + (t.type === "SELL" ? Number(t.total_cost) : -Number(t.total_cost));
          }, 0);
          return {
            id: p.id,
            username: p.username,
            balance: Number(p.balance),
            holdings,
            net_worth: Number(p.balance) + holdings,
            unrealized,
            unrealized_pct: costBasis > 0 ? (unrealized / costBasis) * 100 : 0,
            positions: myPorts.length,
            trades_week: weekTxns.length,
            realized_week: realizedWeek,
          };
        })
        .filter(Boolean) as Array<{
        id: string; username: string; balance: number; holdings: number;
        net_worth: number; unrealized: number; unrealized_pct: number;
        positions: number; trades_week: number; realized_week: number;
      }>;
    },
  });

  // --- Weekly player movers (computed from price_history) ---
  const moversQ = useQuery({
    queryKey: ["weekly-movers"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const [{ data: players }, { data: hist }] = await Promise.all([
        supabase.from("players").select("id, name, image_url, team, price"),
        supabase
          .from("price_history")
          .select("player_id, price, recorded_at")
          .gte("recorded_at", since)
          .order("recorded_at", { ascending: true })
          .limit(40000),
      ]);
      const earliest = new Map<string, number>();
      for (const h of hist ?? []) {
        if (!earliest.has(h.player_id)) earliest.set(h.player_id, Number(h.price));
      }
      const ranked = (players ?? [])
        .map((p) => {
          const start = earliest.get(p.id);
          if (!start || start <= 0) return null;
          const pct = ((Number(p.price) - start) / start) * 100;
          return { ...p, weekPct: pct };
        })
        .filter(Boolean) as Array<{ id: string; name: string; image_url: string | null; team: string; price: number; weekPct: number }>;
      ranked.sort((a, b) => b.weekPct - a.weekPct);
      return { gainers: ranked.slice(0, 3), losers: ranked.slice(-3).reverse() };
    },
  });

  // --- Recent league activity (BUY/SELL from members) ---
  const memberIds = (standingsQ.data ?? []).map((m) => m.id);
  const activityQ = useQuery({
    queryKey: ["league-activity", id, memberIds.sort().join(",")],
    enabled: memberIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transaction_history")
        .select("id, user_id, type, shares, price_per_share, total_cost, created_at, players(name, ticker), profiles(username)")
        .in("user_id", memberIds)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as unknown as ActivityRow[];
    },
  });

  // realtime — refresh activity when any member trades
  useEffect(() => {
    if (!memberIds.length) return;
    const channel = supabase
      .channel(`league-activity-${id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "transaction_history" },
        (payload) => {
          const row = payload.new as { user_id?: string };
          if (row.user_id && memberIds.includes(row.user_id)) {
            qc.invalidateQueries({ queryKey: ["league-activity", id] });
            qc.invalidateQueries({ queryKey: ["league-standings", id] });
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, qc, memberIds]);

  const standings = standingsQ.data ?? [];

  // --- Awards ---
  const sortedByNW = [...standings].sort((a, b) => b.net_worth - a.net_worth);
  const bestGainer = [...standings].sort((a, b) => b.unrealized_pct - a.unrealized_pct)[0];
  const biggestLoser = [...standings].sort((a, b) => a.unrealized_pct - b.unrealized_pct)[0];


  if (leagueQ.isLoading) return <FullPageLoader />;
  if (!leagueQ.data) {
    return (
      <AppShell title="Not found">
        <div className="text-center py-20">
          <div className="text-muted-foreground mb-4">This league doesn't exist or you're not a member.</div>
          <Link to="/leaderboards" className="text-primary font-semibold">Back to leagues</Link>
        </div>
      </AppShell>
    );
  }

  const league = leagueQ.data;
  const totalNetWorth = standings.reduce((s, x) => s + x.net_worth, 0);
  const avgNetWorth = standings.length ? totalNetWorth / standings.length : 0;
  const isCommissioner = user?.id === league.creator_id;

  const copyCode = () => {
    navigator.clipboard.writeText(league.code);
    setCopied(true);
    toast.success("Invite code copied");
    setTimeout(() => setCopied(false), 1500);
  };

  async function deleteLeague() {
    if (!isCommissioner) return;
    setDeleting(true);
    try {
      const { error } = await supabase.from("leagues").delete().eq("id", league.id);
      if (error) throw error;
      toast.success("League deleted");
      qc.invalidateQueries({ queryKey: ["my-leagues"] });
      navigate({ to: "/leaderboards" });
    } catch (e) {
      toast.error((e as Error).message);
      setDeleting(false);
    } finally {
      setConfirmAction(null);
    }
  }

  async function leaveLeague() {
    if (!user) return;
    setLeaving(true);
    try {
      const { error } = await supabase
        .from("league_members")
        .delete()
        .eq("league_id", league.id)
        .eq("user_id", user.id);
      if (error) throw error;
      toast.success("Left league");
      qc.invalidateQueries({ queryKey: ["my-leagues"] });
      navigate({ to: "/leaderboards" });
    } catch (e) {
      toast.error((e as Error).message);
      setLeaving(false);
    } finally {
      setConfirmAction(null);
    }
  }

  return (
    <AppShell title={league.name}>
      <Link to="/leaderboards" className="inline-flex items-center gap-1 text-sm text-muted-foreground mb-4">
        <ArrowLeft className="size-4" /> Leagues
      </Link>

      {/* Banner */}
      <BannerCard
        league={league}
        isCommissioner={isCommissioner}
        onUpdated={() => qc.invalidateQueries({ queryKey: ["league", id] })}
      />

      {/* Header summary */}
      <div className="glass rounded-3xl p-5 mb-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Private League · {standings.length} {standings.length === 1 ? "member" : "members"}
            </div>
            <h2 className="text-2xl font-bold">{league.name}</h2>
          </div>
          <button
            onClick={copyCode}
            className="flex items-center gap-2 rounded-full bg-surface-2 px-3 py-2 text-xs font-mono font-semibold active:scale-95"
          >
            {copied ? <Check className="size-3 text-primary" /> : <Copy className="size-3" />}
            {league.code}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 mt-5">
          <Stat label="Avg net worth" value={formatCurrency(avgNetWorth)} />
          <Stat
            label="Leader"
            value={sortedByNW[0]?.username ?? "—"}
            sub={sortedByNW[0] ? formatCurrency(sortedByNW[0].net_worth) : undefined}
          />
          <Stat label="Total cap" value={formatCurrency(totalNetWorth)} />
        </div>
      </div>

      {/* League members weekly awards */}
      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">League · this week</h3>
      <div className="grid grid-cols-2 gap-3 mb-6">
        <AwardCard
          icon={<Flame className="size-4 text-primary" />}
          label="Best gainer"
          name={bestGainer?.username ?? "—"}
          detail={bestGainer ? `+${bestGainer.unrealized_pct.toFixed(2)}%` : ""}
          accent="up"
        />
        <AwardCard
          icon={<Skull className="size-4" />}
          label="Biggest loser"
          name={biggestLoser?.username ?? "—"}
          detail={biggestLoser ? `${biggestLoser.unrealized_pct.toFixed(2)}%` : ""}
          accent="down"
        />
      </div>

      {/* Top movers (players) — last 7 days */}
      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Top movers · 7d</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        <MoversCard
          title="Top gainers"
          icon={<TrendingUp className="size-4 text-emerald-400" />}
          accent="up"
          players={moversQ.data?.gainers ?? []}
          loading={moversQ.isLoading}
        />
        <MoversCard
          title="Biggest losers"
          icon={<TrendingDown className="size-4 text-rose-400" />}
          accent="down"
          players={moversQ.data?.losers ?? []}
          loading={moversQ.isLoading}
        />
      </div>


      {/* Standings */}
      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Standings</h3>
      <div className="space-y-2 mb-8">
        {sortedByNW.map((m, i) => (
          <div
            key={m.id}
            className={`rounded-2xl px-4 py-3 ${m.id === user?.id ? "bg-gold-soft border border-primary" : "glass"}`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`size-8 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${
                  i === 0 ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
                }`}
              >
                {i === 0 ? <Crown className="size-4" /> : i + 1}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{m.username}</div>
                <div className="text-xs text-muted-foreground">
                  {m.positions} {m.positions === 1 ? "position" : "positions"} · {m.trades_week} trades 7d
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-semibold num">{formatCurrency(m.net_worth)}</div>
                <div className={`text-xs num ${m.unrealized >= 0 ? "ticker-up" : "ticker-down"}`}>
                  {m.unrealized >= 0 ? "+" : ""}
                  {m.unrealized_pct.toFixed(2)}%
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent purchase activity */}
      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Recent activity</h3>
      <ActivityFeed rows={activityQ.data ?? []} loading={activityQ.isLoading} />

      <div className="mt-8 text-center text-xs text-muted-foreground flex items-center justify-center gap-1">
        <Users className="size-3" /> Share code <span className="font-mono font-bold text-foreground">{league.code}</span> with friends to add them.
      </div>

      <div className="mt-6 flex justify-center gap-3">
        {isCommissioner ? (
          <button
            onClick={() => setConfirmAction("delete")}
            disabled={deleting}
            className="inline-flex items-center gap-2 rounded-full border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-400 hover:bg-rose-500/20 active:scale-95 disabled:opacity-50 transition"
          >
            <Trash2 className="size-4" />
            {deleting ? "Deleting…" : "Delete league"}
          </button>
        ) : (
          <button
            onClick={() => setConfirmAction("leave")}
            disabled={leaving}
            className="inline-flex items-center gap-2 rounded-full border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-400 hover:bg-rose-500/20 active:scale-95 disabled:opacity-50 transition"
          >
            {leaving ? "Leaving…" : "Leave league"}
          </button>
        )}
      </div>

      {confirmAction && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          style={{ paddingTop: "max(1rem, env(safe-area-inset-top))", paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
          onClick={() => !(deleting || leaving) && setConfirmAction(null)}
        >
          <div className="glass rounded-3xl p-6 max-w-sm w-full max-h-[90dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-2">
              {confirmAction === "delete" ? `Delete "${league.name}"?` : `Leave "${league.name}"?`}
            </h3>
            <p className="text-sm text-muted-foreground mb-5">
              {confirmAction === "delete"
                ? "This permanently removes all members and activity. This can't be undone."
                : "You'll stop seeing this league's standings and activity. You can rejoin with the invite code."}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmAction(null)}
                disabled={deleting || leaving}
                className="flex-1 rounded-xl glass py-3 text-sm font-semibold disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmAction === "delete" ? deleteLeague : leaveLeague}
                disabled={deleting || leaving}
                className="flex-1 rounded-xl bg-rose-500 text-white py-3 text-sm font-semibold disabled:opacity-50"
              >
                {confirmAction === "delete"
                  ? (deleting ? "Deleting…" : "Delete")
                  : (leaving ? "Leaving…" : "Leave")}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</div>
      <div className="text-sm font-bold num mt-1 truncate">{value}</div>
      {sub && <div className="text-[10px] text-muted-foreground num">{sub}</div>}
    </div>
  );
}

function MoversCard({
  title, icon, accent, players, loading,
}: {
  title: string;
  icon: React.ReactNode;
  accent: "up" | "down";
  players: Array<{ id: string; name: string; team: string; image_url: string | null; weekPct: number; price: number }>;
  loading: boolean;
}) {
  return (
    <div className="glass rounded-2xl p-4">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-3">
        {icon} {title}
      </div>
      {loading && <div className="text-xs text-muted-foreground">Loading…</div>}
      {!loading && players.length === 0 && (
        <div className="text-xs text-muted-foreground">Not enough price history yet.</div>
      )}
      <div className="space-y-2">
        {players.map((p) => (
          <Link
            key={p.id}
            to="/player/$id"
            params={{ id: p.id }}
            className="flex items-center gap-3 rounded-xl bg-surface-2/40 p-2 hover:bg-surface-2 transition"
          >
            <PlayerJersey name={p.name} team={p.team} className="size-10 rounded-full bg-surface-2 shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm truncate">{p.name}</div>
              <div className="text-[10px] text-muted-foreground truncate">{p.team}</div>
            </div>
            <div className={`text-sm font-bold num ${accent === "up" ? "ticker-up" : "ticker-down"}`}>
              {p.weekPct >= 0 ? "+" : ""}{p.weekPct.toFixed(2)}%
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function AwardCard({
  icon, label, name, detail, accent,
}: { icon: React.ReactNode; label: string; name: string; detail: string; accent?: "up" | "down" }) {
  return (
    <div className="glass rounded-2xl p-4">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
        {icon} {label}
      </div>
      <div className="font-bold mt-2 truncate">{name}</div>
      <div className={`text-xs num ${accent === "up" ? "ticker-up" : accent === "down" ? "ticker-down" : "text-muted-foreground"}`}>
        {detail}
      </div>
    </div>
  );
}

function BannerCard({
  league, isCommissioner, onUpdated,
}: {
  league: { id: string; banner_url: string | null };
  isCommissioner: boolean;
  onUpdated: () => void;
}) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    if (!league.banner_url) { setSignedUrl(null); return; }
    supabase.storage.from("league-banners")
      .createSignedUrl(league.banner_url, 60 * 60)
      .then(({ data }) => { if (active) setSignedUrl(data?.signedUrl ?? null); });
    return () => { active = false; };
  }, [league.banner_url]);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error("Image must be under 5MB"); return; }
    setUploading(true);
    try {
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `${league.id}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("league-banners")
        .upload(path, file, { contentType: file.type, upsert: true });
      if (upErr) throw upErr;
      const { error: dbErr } = await supabase
        .from("leagues")
        .update({ banner_url: path })
        .eq("id", league.id);
      if (dbErr) throw dbErr;
      toast.success("Banner updated");
      onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="relative mb-5 rounded-3xl overflow-hidden border border-border h-40 bg-surface-2">
      {signedUrl ? (
        <img src={signedUrl} alt="League banner" className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-muted-foreground">
          <ImageIcon className="size-8 opacity-50" />
        </div>
      )}
      {isCommissioner && (
        <>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onPick}
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="absolute bottom-3 right-3 rounded-full bg-background/80 backdrop-blur px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 border border-border active:scale-95 disabled:opacity-50"
          >
            <ImageIcon className="size-3" />
            {uploading ? "Uploading…" : league.banner_url ? "Change banner" : "Add banner"}
          </button>
        </>
      )}
    </div>
  );
}

function ActivityFeed({ rows, loading }: { rows: ActivityRow[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="glass rounded-2xl p-6 text-center text-xs text-muted-foreground">Loading activity…</div>
    );
  }
  if (rows.length === 0) {
    return (
      <div className="glass rounded-2xl p-6 text-center text-xs text-muted-foreground">
        No trades yet. Buys and sells from league members will show up here.
      </div>
    );
  }
  return (
    <div className="glass rounded-2xl overflow-hidden divide-y divide-border">
      {rows.map((r) => {
        const isBuy = r.type === "BUY";
        const player = r.players;
        const label = player ? `${player.name}${player.ticker ? ` (${player.ticker})` : ""}` : "player";
        const shares = Number(r.shares);
        const sharesLabel = shares % 1 === 0 ? shares.toString() : shares.toFixed(4).replace(/\.?0+$/, "");
        return (
          <div key={r.id} className="flex items-center gap-3 px-4 py-3">
            <div
              className={`size-8 rounded-full flex items-center justify-center shrink-0 ${
                isBuy ? "bg-emerald-500/15" : "bg-rose-500/15"
              }`}
            >
              {isBuy ? (
                <ArrowUpRight className="size-4 text-[hsl(var(--ticker-up))]" />
              ) : (
                <ArrowDownRight className="size-4 text-[hsl(var(--ticker-down))]" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm truncate">
                <span className="font-semibold">{r.profiles?.username ?? "player"}</span>{" "}
                <span className="text-muted-foreground">
                  {isBuy ? "bought" : "sold"} {sharesLabel} × {label}
                </span>
              </div>
              <div className="text-[10px] text-muted-foreground">
                {new Date(r.created_at).toLocaleString(undefined, {
                  month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
                })}
              </div>
            </div>
            <div className="text-sm font-semibold num shrink-0">{formatCurrency(Number(r.total_cost))}</div>
          </div>
        );
      })}
    </div>
  );
}


import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Returns a Map<playerId, basePrice> where basePrice is each player's first
 * recorded price after local midnight. This matches the player detail page's
 * 1D "today" calculation exactly.
 */
export function useDailyOpens() {
  return useQuery({
    queryKey: ["daily-opens", new Date().toDateString()],
    staleTime: 10_000,
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const { data, error } = await supabase
        .from("price_history")
        .select("player_id, price, recorded_at")
        .gte("recorded_at", start.toISOString())
        .order("recorded_at", { ascending: true })
        .limit(40000);
      if (error) throw error;
      const map = new Map<string, number>();
      for (const r of data ?? []) {
        // First (oldest) entry per player wins.
        if (!map.has(r.player_id)) map.set(r.player_id, Number(r.price));
      }
      return map;
    },
  });
}

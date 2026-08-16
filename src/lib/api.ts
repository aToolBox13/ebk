import { supabase } from "@/integrations/supabase/client";

const FUNCTIONS_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export async function callEdge<T = unknown>(name: string, body?: unknown): Promise<T> {
  const res = await fetch(`${FUNCTIONS_URL}/${name}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: KEY, Authorization: `Bearer ${KEY}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  return (await res.json()) as T;
}

export async function executeBuy(playerId: string, shares: number, thesis?: string) {
  const { data, error } = await supabase.rpc("execute_buy", {
    p_player_id: playerId,
    p_shares: shares,
    p_thesis: thesis ?? undefined,
  });
  if (error) throw error;
  return data;
}

export async function executeSell(playerId: string, shares: number, thesis?: string) {
  const { data, error } = await supabase.rpc("execute_sell", {
    p_player_id: playerId,
    p_shares: shares,
    p_thesis: thesis ?? undefined,
  });
  if (error) throw error;
  return data;
}

export async function claimWeeklyAllowance() {
  const { data, error } = await supabase.rpc("claim_weekly_allowance");
  if (error) throw error;
  return data as { ok: boolean; reason?: string; granted?: number; next_at?: string };
}

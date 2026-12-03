import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * The club this deployment follows lives on the coaches' profiles
 * (api_football_team_id). There can be more than one coach, so this picks a
 * coach who has a club set, most recently updated first. updateClub writes
 * the same team to every coach, so they all agree anyway; the ordering just
 * makes the pick deterministic.
 *
 * Same `{ data }` shape as the single-coach query it replaces:
 * `data?.api_football_team_id`.
 */
export function selectClubProfile(supabase: SupabaseClient) {
  return supabase
    .from("profiles")
    .select("api_football_team_id")
    .eq("role", "coach")
    .not("api_football_team_id", "is", null)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
}

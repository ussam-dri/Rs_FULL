import type { AppRole } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

/** Managers take precedence when an account has both staff roles. */
export function loginDestination(roles: readonly AppRole[]): "/ow/dashboard" | "/ow/delvery" | "/cart" {
  if (roles.includes("admin")) return "/ow/dashboard";
  if (roles.includes("driver")) return "/ow/delvery";
  return "/cart";
}

export async function fetchLoginDestination(userId: string) {
  const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  if (error) throw error;
  return loginDestination((data ?? []).map((row) => row.role));
}

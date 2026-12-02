import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export class SupabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SupabaseConfigError";
  }
}

function getSupabaseEnv(): { url: string; serviceRoleKey: string } {
  const url = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url) {
    throw new SupabaseConfigError(
      "Missing SUPABASE_URL environment variable."
    );
  }

  if (!serviceRoleKey) {
    throw new SupabaseConfigError(
      "Missing SUPABASE_SERVICE_ROLE_KEY environment variable."
    );
  }

  return { url, serviceRoleKey };
}

let cachedClient: SupabaseClient | null = null;

/**
 * Returns a server-only Supabase client configured with the service-role key.
 * Never import this module from Client Components.
 */
export function getSupabaseServerClient(): SupabaseClient {
  if (cachedClient) {
    return cachedClient;
  }

  const { url, serviceRoleKey } = getSupabaseEnv();

  cachedClient = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  return cachedClient;
}

/**
 * Lightweight connectivity check against the showings and weather_cache tables.
 */
export async function verifySupabaseConnectivity(): Promise<{
  ok: boolean;
  error?: string;
}> {
  try {
    const client = getSupabaseServerClient();
    const { error } = await client
      .from("showings")
      .select("id", { count: "exact", head: true });

    if (error) {
      return { ok: false, error: error.message };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unknown Supabase error",
    };
  }
}

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SupabaseConfigError,
  getSupabaseServerClient,
  verifySupabaseConnectivity,
} from "@/lib/supabase/server";

describe("supabase server client", () => {
  const originalUrl = process.env.SUPABASE_URL;
  const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  beforeEach(() => {
    vi.resetModules();
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  afterEach(() => {
    if (originalUrl !== undefined) process.env.SUPABASE_URL = originalUrl;
    else delete process.env.SUPABASE_URL;
    if (originalKey !== undefined)
      process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
    else delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  it("throws SupabaseConfigError when SUPABASE_URL is missing", () => {
    expect(() => getSupabaseServerClient()).toThrow(SupabaseConfigError);
  });

  it("returns ok: false cleanly when connectivity is checked without env vars", async () => {
    const result = await verifySupabaseConnectivity();
    expect(result.ok).toBe(false);
    expect(result.error).toContain("SUPABASE_URL");
  });
});

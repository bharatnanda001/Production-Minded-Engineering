-- Showing Day Planner — Initial Schema Migration
-- Creates weather_cache and showings tables, constraints, indexes,
-- updated_at triggers, and Row Level Security (RLS) policies.

-- Ensure pgcrypto is available for gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Shared trigger function to maintain updated_at timestamps
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- ============================================================================
-- Table: weather_cache
-- Stores 7-day city forecast payloads from Open-Meteo to avoid redundant API calls.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.weather_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  city TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  forecast_date DATE NOT NULL,
  forecast_data JSONB NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT weather_cache_city_check CHECK (
    city IN ('Brampton', 'Mississauga', 'Toronto', 'Vaughan', 'Oakville', 'Milton')
  ),
  CONSTRAINT weather_cache_city_forecast_date_key UNIQUE (city, forecast_date),
  CONSTRAINT weather_cache_expires_after_fetched CHECK (expires_at >= fetched_at)
);

CREATE INDEX IF NOT EXISTS idx_weather_cache_city_fetched_at
  ON public.weather_cache (city, fetched_at DESC);

CREATE INDEX IF NOT EXISTS idx_weather_cache_expires_at
  ON public.weather_cache (expires_at);

DROP TRIGGER IF EXISTS trg_weather_cache_updated_at ON public.weather_cache;
CREATE TRIGGER trg_weather_cache_updated_at
  BEFORE UPDATE ON public.weather_cache
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Table: showings
-- Stores planned property showings for GTA real estate agents.
-- Weather risk is NOT persisted here; it is derived dynamically from weather_cache.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.showings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_address TEXT NOT NULL,
  city TEXT NOT NULL,
  showing_date DATE NOT NULL,
  time_slot TEXT NOT NULL,
  agent_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  CONSTRAINT showings_property_address_not_empty CHECK (char_length(trim(property_address)) > 0),
  CONSTRAINT showings_agent_name_not_empty CHECK (char_length(trim(agent_name)) > 0),
  CONSTRAINT showings_city_check CHECK (
    city IN ('Brampton', 'Mississauga', 'Toronto', 'Vaughan', 'Oakville', 'Milton')
  ),
  CONSTRAINT showings_time_slot_check CHECK (
    time_slot IN ('10 AM - 12 PM', '12 PM - 2 PM', '2 PM - 4 PM', '4 PM - 6 PM')
  )
);

CREATE INDEX IF NOT EXISTS idx_showings_date_slot
  ON public.showings (showing_date ASC, time_slot ASC);

CREATE INDEX IF NOT EXISTS idx_showings_city_date
  ON public.showings (city, showing_date ASC);

DROP TRIGGER IF EXISTS trg_showings_updated_at ON public.showings;
CREATE TRIGGER trg_showings_updated_at
  BEFORE UPDATE ON public.showings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Row Level Security (RLS)
-- All database reads/writes execute exclusively through Next.js server-side
-- route handlers and services using SUPABASE_SERVICE_ROLE_KEY.
-- Enabling RLS with no anon/authenticated policies enforces deny-by-default
-- for any browser-exposed keys.
-- ============================================================================
ALTER TABLE public.weather_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.showings ENABLE ROW LEVEL SECURITY;

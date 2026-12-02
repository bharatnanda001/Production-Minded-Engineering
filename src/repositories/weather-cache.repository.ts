import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CityName } from "@/lib/cities";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { NormalizedForecast } from "@/types/weather";

export interface WeatherCacheRecord {
  id: string;
  city: CityName;
  latitude: number;
  longitude: number;
  forecastDate: string;
  forecastData: NormalizedForecast;
  fetchedAt: string;
  expiresAt: string;
}

export interface UpsertWeatherCacheInput {
  city: CityName;
  latitude: number;
  longitude: number;
  forecastDate: string;
  forecastData: NormalizedForecast;
  fetchedAt: string;
  expiresAt: string;
}

export interface WeatherCacheRepository {
  getLatestByCity(city: CityName): Promise<WeatherCacheRecord | null>;
  upsertForecast(input: UpsertWeatherCacheInput): Promise<WeatherCacheRecord>;
}

interface WeatherCacheRow {
  id: string;
  city: CityName;
  latitude: number;
  longitude: number;
  forecast_date: string;
  forecast_data: NormalizedForecast;
  fetched_at: string;
  expires_at: string;
}

function mapRowToRecord(row: WeatherCacheRow): WeatherCacheRecord {
  return {
    id: row.id,
    city: row.city,
    latitude: row.latitude,
    longitude: row.longitude,
    forecastDate: row.forecast_date,
    forecastData: row.forecast_data,
    fetchedAt: row.fetched_at,
    expiresAt: row.expires_at,
  };
}

export function createWeatherCacheRepository(
  clientFactory: () => SupabaseClient = getSupabaseServerClient
): WeatherCacheRepository {
  return {
    async getLatestByCity(city: CityName): Promise<WeatherCacheRecord | null> {
      const supabase = clientFactory();
      const { data, error } = await supabase
        .from("weather_cache")
        .select(
          "id, city, latitude, longitude, forecast_date, forecast_data, fetched_at, expires_at"
        )
        .eq("city", city)
        .order("fetched_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        throw new Error(`Failed to read weather_cache: ${error.message}`);
      }

      if (!data) {
        return null;
      }

      const row = data as WeatherCacheRow;
      if (
        !row.forecast_data ||
        !Array.isArray(row.forecast_data.daily) ||
        !Array.isArray(row.forecast_data.hourly)
      ) {
        return null;
      }

      return mapRowToRecord(row);
    },

    async upsertForecast(
      input: UpsertWeatherCacheInput
    ): Promise<WeatherCacheRecord> {
      const supabase = clientFactory();
      const payload = {
        city: input.city,
        latitude: input.latitude,
        longitude: input.longitude,
        forecast_date: input.forecastDate,
        forecast_data: input.forecastData,
        fetched_at: input.fetchedAt,
        expires_at: input.expiresAt,
      };

      const { data, error } = await supabase
        .from("weather_cache")
        .upsert(payload, { onConflict: "city,forecast_date" })
        .select(
          "id, city, latitude, longitude, forecast_date, forecast_data, fetched_at, expires_at"
        )
        .single();

      if (error) {
        throw new Error(`Failed to upsert weather_cache: ${error.message}`);
      }

      return mapRowToRecord(data as WeatherCacheRow);
    },
  };
}

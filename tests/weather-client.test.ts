import { describe, expect, it } from "vitest";
import { getCityConfig } from "@/lib/cities";
import {
  buildOpenMeteoUrl,
  fetchOpenMeteoForecast,
  WeatherClientError,
} from "@/lib/weather/client";

const VALID_FIXTURE = {
  latitude: 43.7315,
  longitude: -79.7624,
  timezone: "America/Toronto",
  hourly: {
    time: ["2026-12-01T10:00", "2026-12-01T11:00"],
    temperature_2m: [8.5, 9.2],
    apparent_temperature: [6.5, 7.4],
    precipitation_probability: [10, 15],
    precipitation: [0, 0],
    rain: [0, 0],
    showers: [0, 0],
    weather_code: [1, 2],
    wind_speed_10m: [12, 14],
    wind_gusts_10m: [20, 22],
    cloud_cover: [25, 40],
  },
  daily: {
    time: ["2026-12-01"],
    weather_code: [1],
    temperature_2m_max: [10.0],
    temperature_2m_min: [2.0],
    precipitation_probability_max: [15],
    precipitation_sum: [0],
    wind_speed_10m_max: [15],
    wind_gusts_10m_max: [24],
  },
};

describe("Open-Meteo weather client", () => {
  const brampton = getCityConfig("Brampton");

  it("builds URL with Toronto timezone and required weather fields", () => {
    const url = buildOpenMeteoUrl(brampton);
    const parsed = new URL(url);
    expect(parsed.searchParams.get("timezone")).toBe("America/Toronto");
    expect(parsed.searchParams.get("forecast_days")).toBe("7");
    expect(parsed.searchParams.get("latitude")).toBe("43.7315");
    expect(parsed.searchParams.get("longitude")).toBe("-79.7624");
    expect(parsed.searchParams.get("hourly")).toContain("apparent_temperature");
    expect(parsed.searchParams.get("hourly")).toContain("wind_gusts_10m");
  });

  it("fetches and validates a valid Open-Meteo response", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(JSON.stringify(VALID_FIXTURE), { status: 200 });

    const data = await fetchOpenMeteoForecast(brampton, { fetchFn: mockFetch });
    expect(data.timezone).toBe("America/Toronto");
    expect(data.hourly.time).toHaveLength(2);
    expect(data.daily.time).toHaveLength(1);
  });

  it("throws RATE_LIMITED on HTTP 429", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response("Too Many Requests", { status: 429 });

    await expect(
      fetchOpenMeteoForecast(brampton, { fetchFn: mockFetch })
    ).rejects.toMatchObject({
      name: "WeatherClientError",
      code: "RATE_LIMITED",
      status: 429,
    });
  });

  it("throws UPSTREAM_HTTP_ERROR on HTTP 503", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response("Service Unavailable", { status: 503 });

    await expect(
      fetchOpenMeteoForecast(brampton, { fetchFn: mockFetch })
    ).rejects.toMatchObject({
      code: "UPSTREAM_HTTP_ERROR",
      status: 503,
    });
  });

  it("throws INVALID_JSON on malformed response body", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response("{not-json", { status: 200 });

    await expect(
      fetchOpenMeteoForecast(brampton, { fetchFn: mockFetch })
    ).rejects.toMatchObject({
      code: "INVALID_JSON",
    });
  });

  it("throws VALIDATION_ERROR when payload fails Zod schema", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ timezone: "UTC", hourly: {} }), {
        status: 200,
      });

    await expect(
      fetchOpenMeteoForecast(brampton, { fetchFn: mockFetch })
    ).rejects.toBeInstanceOf(WeatherClientError);

    await expect(
      fetchOpenMeteoForecast(brampton, { fetchFn: mockFetch })
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("throws TIMEOUT when request exceeds timeoutMs", async () => {
    const mockFetch: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        });
      });

    await expect(
      fetchOpenMeteoForecast(brampton, { fetchFn: mockFetch, timeoutMs: 10 })
    ).rejects.toMatchObject({
      code: "TIMEOUT",
    });
  });
});

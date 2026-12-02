import { z } from "zod";

const nullableNumberArray = z.array(z.number().nullable());

export const openMeteoHourlySchema = z.object({
  time: z.array(z.string()).min(1, "Hourly time array must not be empty"),
  temperature_2m: nullableNumberArray,
  apparent_temperature: nullableNumberArray,
  precipitation_probability: nullableNumberArray,
  precipitation: nullableNumberArray,
  rain: nullableNumberArray,
  showers: nullableNumberArray,
  weather_code: nullableNumberArray,
  wind_speed_10m: nullableNumberArray,
  wind_gusts_10m: nullableNumberArray,
  cloud_cover: nullableNumberArray,
});

export const openMeteoDailySchema = z.object({
  time: z.array(z.string()).min(1, "Daily time array must not be empty"),
  weather_code: nullableNumberArray,
  temperature_2m_max: nullableNumberArray,
  temperature_2m_min: nullableNumberArray,
  precipitation_probability_max: nullableNumberArray,
  precipitation_sum: nullableNumberArray,
  wind_speed_10m_max: nullableNumberArray,
  wind_gusts_10m_max: nullableNumberArray,
});

export const openMeteoResponseSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.literal("America/Toronto"),
  hourly: openMeteoHourlySchema,
  daily: openMeteoDailySchema,
});

export type OpenMeteoResponse = z.infer<typeof openMeteoResponseSchema>;

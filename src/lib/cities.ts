export const SUPPORTED_CITIES = [
  "Brampton",
  "Mississauga",
  "Toronto",
  "Vaughan",
  "Oakville",
  "Milton",
] as const;

export type CityName = (typeof SUPPORTED_CITIES)[number];

export interface CityConfig {
  readonly name: CityName;
  readonly latitude: number;
  readonly longitude: number;
  readonly region: string;
}

export const CITY_CONFIGS: readonly CityConfig[] = [
  { name: "Brampton", latitude: 43.7315, longitude: -79.7624, region: "Peel Region" },
  { name: "Mississauga", latitude: 43.5890, longitude: -79.6441, region: "Peel Region" },
  { name: "Toronto", latitude: 43.6532, longitude: -79.3832, region: "Metro Toronto" },
  { name: "Vaughan", latitude: 43.8561, longitude: -79.5085, region: "York Region" },
  { name: "Oakville", latitude: 43.4675, longitude: -79.6877, region: "Halton Region" },
  { name: "Milton", latitude: 43.5183, longitude: -79.8774, region: "Halton Region" },
] as const;

export const DEFAULT_CITY: CityName = "Toronto";

const CITY_BY_NAME = new Map<string, CityConfig>(
  CITY_CONFIGS.map((city) => [city.name, city])
);

export function isSupportedCity(value: string): value is CityName {
  return CITY_BY_NAME.has(value);
}

export function getCityConfig(city: CityName): CityConfig {
  const config = CITY_BY_NAME.get(city);
  if (!config) {
    throw new Error(`Unsupported city: ${city}`);
  }
  return config;
}

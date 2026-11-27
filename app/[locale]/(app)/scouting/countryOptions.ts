import "server-only";
import { getCountries } from "@/lib/api-football/cache";
import type { Country } from "@/lib/api-football/client";
import type { ComboboxCountry } from "@/components/CountryCombobox";

// API-Football's /countries (cached, long TTL): flags for the players and
// the nationality picker. Empty when the API is unreachable.
export async function loadCountries(): Promise<{ countries: Country[]; options: ComboboxCountry[] }> {
  const countries = await getCountries().catch(() => [] as Country[]);
  return {
    countries,
    options: countries
      .filter((c) => c.flag && c.name !== "World")
      .map((c) => ({ name: c.name, flag: c.flag, code: c.code })),
  };
}

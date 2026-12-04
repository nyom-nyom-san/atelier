/**
 * Offline city list for the "Based in" picker and the globe.
 *
 * The data (src/data/cities.generated.json, ~24,000 cities of 15,000+ people, from GeoNames) is NOT in
 * the main bundle: it is loaded the first time something calls loadCities(), so the rest of the app
 * stays fast. Rebuild it with scripts/build-cities.mjs.
 *
 * A person's location is saved as ONE number, the GeoNames city id (see FounderProfile.baseCityId).
 * Name and coordinates are looked up here, so nothing a user types can end up as a wrong place.
 */

export interface City {
  id: number;
  name: string;
  countryCode: string;
  country: string;
  continent: string;
  /** Readable region code when we have one, e.g. "AL" for Alabama or "ENG" for England. Else "". */
  admin: string;
  lat: number;
  lng: number;
  population: number;
  /** lower-case, no accents: what the search box matches against */
  key: string;
}

export interface Country {
  code: string;
  name: string;
  continent: string;
}

export interface CityData {
  continents: { code: string; name: string }[];
  countries: Country[];
  cities: City[];
  byId: Map<number, City>;
}

type RawData = {
  continents: [string, string][];
  countries: [string, string, string][];
  cities: [number, string, string, string, number, number, number][];
};

const ADMIN_NAMES: Record<string, string> = {
  ENG: 'England',
  SCT: 'Scotland',
  WLS: 'Wales',
  NIR: 'Northern Ireland',
};

export function normalise(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

let cache: Promise<CityData> | null = null;

export function loadCities(): Promise<CityData> {
  if (!cache) {
    cache = import('./cities.generated.json').then((mod) => {
      const raw = (mod.default ?? mod) as unknown as RawData;
      const countries: Country[] = raw.countries.map(([code, name, continent]) => ({ code, name, continent }));
      const countryByCode = new Map(countries.map((c) => [c.code, c]));
      const cities: City[] = raw.cities.map(([id, name, countryCode, admin, lat, lng, population]) => {
        const country = countryByCode.get(countryCode);
        return {
          id,
          name,
          countryCode,
          country: country?.name ?? countryCode,
          continent: country?.continent ?? '',
          admin,
          lat,
          lng,
          population,
          key: normalise(name),
        };
      });
      return {
        continents: raw.continents.map(([code, name]) => ({ code, name })),
        countries,
        cities,
        byId: new Map(cities.map((c) => [c.id, c])),
      };
    });
    // if the file failed to load once (offline on first try), allow another attempt
    cache.catch(() => {
      cache = null;
    });
  }
  return cache;
}

export function countriesIn(data: CityData, continentCode: string): Country[] {
  return data.countries.filter((c) => c.continent === continentCode);
}

/** The biggest cities of a country, biggest first */
export function topCities(data: CityData, countryCode: string, limit = 12): City[] {
  const out: City[] = [];
  for (const city of data.cities) {
    if (city.countryCode === countryCode) {
      out.push(city);
      if (out.length >= limit) break;
    }
  }
  return out;
}

/** Search by name, any country. Names that start with the text come first, biggest cities first. */
export function searchCities(data: CityData, query: string, limit = 8): City[] {
  const q = normalise(query);
  if (q.length < 2) return [];
  const starts: City[] = [];
  const contains: City[] = [];
  for (const city of data.cities) {
    if (city.key.startsWith(q)) {
      starts.push(city);
      if (starts.length >= limit) break;
    } else if (contains.length < limit && city.key.includes(q)) {
      contains.push(city);
    }
  }
  return [...starts, ...contains].slice(0, limit);
}

/** "England" for ENG, "AL" for AL, "" when we have nothing readable */
export function adminLabel(city: City): string {
  return ADMIN_NAMES[city.admin] ?? city.admin;
}

/** "London, England, United Kingdom": enough to tell two Birminghams apart */
export function formatCityLong(city: City): string {
  return [city.name, adminLabel(city), city.country].filter(Boolean).join(', ');
}

/** "London, United Kingdom" */
export function formatCityShort(city: City): string {
  return `${city.name}, ${city.country}`;
}

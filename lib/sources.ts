// Free, key-less data sources. Every function returns null on failure so callers can fall back.
import type { City } from './types';

const UA = 'saturday-planner-demo/1.0';
const cache = new Map<string, { at: number; value: unknown }>();
const TTL = 30 * 60 * 1000;

async function getJSON<T>(url: string, timeoutMs = 6000): Promise<T | null> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL) return hit.value as T;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const value = (await res.json()) as T;
    cache.set(url, { at: Date.now(), value });
    return value;
  } catch {
    return null;
  }
}

/** Nominatim. Returns 'notfound' when the service answered but the text is not a town or city. */
export async function geocodeCity(q: string): Promise<City | 'notfound' | null> {
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&limit=3&addressdetails=1&accept-language=en`;
  const rows = await getJSON<any[]>(url, 6000);
  if (!rows) return null;
  const hit = rows.find(
    (r) =>
      (r.category === 'boundary' || r.category === 'place') &&
      !['country', 'state', 'continent', 'house', 'road'].includes(r.addresstype),
  );
  if (!hit) return 'notfound';
  return {
    name: hit.name || q,
    display: String(hit.display_name || q).split(',').slice(0, 3).join(',').trim(),
    lat: Number(hit.lat),
    lon: Number(hit.lon),
    cc: hit.address?.country_code || '',
  };
}

export interface OsmHit {
  name: string;
  tag: string; // key:value
  lat: number;
  lon: number;
  area?: string;
}

/** Photon (OpenStreetMap search by komoot): named places with any of the given tags, nearest first. */
export async function osmNear(lat: number, lon: number, radiusKm: number, tags: string[], limit = 50): Promise<OsmHit[] | null> {
  const tagQ = tags.map((t) => `&osm_tag=${encodeURIComponent(t)}`).join('');
  const url = `https://photon.komoot.io/reverse?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}&radius=${radiusKm}&limit=${limit}&lang=en${tagQ}`;
  const data = await getJSON<{ features: any[] }>(url, 6000);
  if (!data?.features) return null;
  return data.features
    .filter((f) => f.properties?.name && f.geometry?.coordinates)
    .map((f) => ({
      name: String(f.properties.name).trim(),
      tag: `${f.properties.osm_key}:${f.properties.osm_value}`,
      lat: f.geometry.coordinates[1],
      lon: f.geometry.coordinates[0],
      area: f.properties.district || f.properties.locality || f.properties.street,
    }));
}

export interface WikiHit {
  title: string;
  description: string;
  lat: number;
  lon: number;
}

/** Wikipedia articles with coordinates within 10 km: a cheap signal for "people actually know this place". */
export async function wikiNear(lat: number, lon: number): Promise<WikiHit[] | null> {
  const url =
    `https://en.wikipedia.org/w/api.php?action=query&generator=geosearch&ggscoord=${lat.toFixed(4)}%7C${lon.toFixed(4)}` +
    `&ggsradius=10000&ggslimit=300&prop=coordinates%7Cdescription&colimit=300&format=json&origin=*`;
  const data = await getJSON<{ query?: { pages?: Record<string, any> } }>(url, 6000);
  if (!data) return null;
  return Object.values(data.query?.pages || {})
    .filter((p) => p.coordinates?.[0])
    .map((p) => ({
      title: String(p.title),
      description: String(p.description || ''),
      lat: p.coordinates[0].lat,
      lon: p.coordinates[0].lon,
    }));
}

// getActivityOptions and getFoodOptions: gather real candidates from OpenStreetMap (via Photon),
// Wikipedia and the curated dataset, and normalise them into one Place shape.
import { CATEGORIES, INTEREST_TAGS, OSM_TO_CATEGORY, distKm, normName, priceLevel } from '../catalog';
import { CURATED, findCurated, type Row } from '../mockData';
import { osmNear, wikiNear, type WikiHit } from '../sources';
import type { City, Level, Place, Prefs, Source } from '../types';

const JUNK = /^((pure )?veg(etarian)? )?(park|garden|restaurant|canteen|cafe|hotel|bar|temple|library|museum|mall|food court)[\s#\d]*$/i;
const INSTITUTIONAL = /canteen|mess\b|hostel|staff|employees|office|school|college|hospital/i;
const VEG_NAME = /\bveg\b|vegetarian|pure veg|udupi|udipi|sattvik|satvik|saravana|sagar\b|bhavan\b|darshini|vegan/i;
const NONVEG_NAME = /biryani|kebab|kabab|chicken|mutton|fish|seafood|bbq|barbeque|grill|steak|meat|military hotel|kfc|mcdonald|burger king/i;
const CHEAP_NAME = /darshini|tiffin|sagar\b|bhavan\b|canteen|chai|tea\b|mess\b|bakery|juice|chaat|udupi|udipi/i;
const PRICEY_NAME = /brew|bistro|skyline|lounge|\bbar\b|kitchen & bar|grill|sky|fine|steak|taproom|social/i;

function makePlace(p: {
  name: string; category: string; lat: number; lon: number; source: Source; area?: string; note?: string; notable?: boolean;
  cost?: number; crowd?: Level; veg?: Place['veg']; interests?: string[];
}, city: City): Place | null {
  const cat = CATEGORIES[p.category];
  if (!cat) return null;
  const price = priceLevel(city.cc, city.name);
  const round = (v: number) => Math.round((v * price.mult) / price.round) * price.round;
  return {
    id: `${p.source}:${normName(p.name)}`,
    name: p.name,
    kind: cat.kind,
    category: p.category,
    lat: p.lat,
    lon: p.lon,
    area: p.area,
    source: p.source,
    notable: p.notable,
    note: p.note,
    // Curated prices are already city-specific; estimated ones get the city's price level applied.
    cost: p.cost != null ? (city.cc === 'in' ? p.cost : round(p.cost)) : round(cat.cost),
    duration: cat.duration,
    crowd: p.crowd ?? cat.crowd,
    effort: cat.effort,
    veg: p.veg,
    interests: [...new Set([...cat.interests, ...(p.interests || [])])],
    score: 0,
  };
}

function fromCurated(rows: Row[], city: City, kind: 'activity' | 'food'): Place[] {
  return rows
    .filter((r) => CATEGORIES[r[1]]?.kind === kind)
    .map(([name, category, lat, lon, area, cost, crowd, note, veg, interests]) =>
      makePlace({ name, category, lat, lon, area, cost, crowd, note, veg, interests, source: 'curated', notable: true }, city))
    .filter((p): p is Place => !!p);
}

const WIKI_SKIP = /constituency|station|school|college|university|institute|hospital|siege|bombing|incident|company|corporation|upcoming|former|inscription|hotel\b|club\b|court\b|legislature|department|laborator|stadium|cemetery|airport|statue|sculpture/i;
const WIKI_PLACEISH = /neighbou?rhood|village|suburb|locality|\broad\b|street|district|area in|town\b/i;
const WIKI_RULES: [RegExp, string][] = [
  [/national park|forest|\bhill\b|wildlife|nature reserve/i, 'nature_reserve'],
  [/botanical|garden|\bpark\b|\blake\b|\btank\b|beach|promenade|reservoir/i, 'park'],
  [/art gallery|art museum|gallery/i, 'gallery'],
  [/museum|planetarium|aquarium/i, 'museum'],
  [/palace|\bfort\b|fortress|monument|mausoleum|tomb|memorial|historic|heritage|stepwell|archaeolog/i, 'historic'],
  [/temple|church|mosque|basilica|cathedral|gurdwara|shrine|dargah|monastery/i, 'worship'],
  [/shopping mall|\bmall\b/i, 'mall'],
  [/market|bazaar/i, 'market'],
  [/concert hall|auditorium|theat(re|er)|performing arts|cultural cent/i, 'theatre'],
];

function classifyWiki(w: WikiHit): string | null {
  if (WIKI_SKIP.test(w.description) || WIKI_SKIP.test(w.title)) return null;
  const titleCat = WIKI_RULES.find(([re]) => re.test(w.title))?.[1];
  if (titleCat) return titleCat;
  if (WIKI_PLACEISH.test(w.description)) return null;
  return WIKI_RULES.find(([re]) => re.test(w.description))?.[1] ?? null;
}

function dedupe(places: Place[]): Place[] {
  // Curated first, then Wikipedia, then OSM: the first copy of a place wins.
  const rank: Record<Source, number> = { curated: 0, wikipedia: 1, osm: 2, generic: 3 };
  const sorted = [...places].sort((a, b) => rank[a.source] - rank[b.source]);
  const kept: Place[] = [];
  for (const p of sorted) {
    const n = normName(p.name);
    const dup = kept.find((k) => {
      const kn = normName(k.name);
      const near = distKm(k, p) < 1.2;
      return kn === n || (near && n.length >= 6 && kn.length >= 6 && (kn.startsWith(n) || n.startsWith(kn)));
    });
    if (dup) {
      if (p.source !== 'osm') dup.notable = true;
      continue;
    }
    kept.push(p);
  }
  return kept;
}

export interface OptionsResult {
  places: Place[];
  sources: Source[];
  failed: string[];
  missingInterests: string[];
}

export async function getActivityOptions(city: City, prefs: Prefs): Promise<OptionsResult> {
  const wanted = prefs.interests.filter((i) => INTEREST_TAGS[i]);
  // Always look up walk-able green space too: it is the safest filler when nothing else matches.
  const groups = [...new Set([...wanted, 'walks'])].slice(0, 6);
  const failed: string[] = [];

  const [wiki, ...osmGroups] = await Promise.all([
    wikiNear(city.lat, city.lon),
    ...groups.map((g) => osmNear(city.lat, city.lon, 8, INTEREST_TAGS[g], 50)),
  ]);
  if (!wiki) failed.push('Wikipedia');
  if (osmGroups.some((g) => !g)) failed.push('OpenStreetMap');

  const all: Place[] = [];
  const curated = findCurated(prefs.city) || findCurated(city.name);
  if (curated) all.push(...fromCurated(CURATED[curated.key].rows, city, 'activity'));

  for (const w of wiki || []) {
    const category = classifyWiki(w);
    if (!category || JUNK.test(w.title)) continue;
    const name = w.title.replace(/,.*$/, '').replace(/\s*\(.*?\)\s*/g, ' ').trim();
    // Places with their own Wikipedia article draw visitors: assume at least a medium crowd.
    const base = CATEGORIES[category].crowd;
    const p = makePlace({ name, category, lat: w.lat, lon: w.lon, source: 'wikipedia', notable: true, note: w.description, crowd: base === 'low' ? 'medium' : base }, city);
    if (p) all.push(p);
  }

  // Pocket parks and neighbourhood shrines are real but make poor suggestions: only keep
  // these categories from OSM when Wikipedia or the curated list also knows the place.
  const needsNotability = new Set(['park', 'garden', 'worship', 'historic', 'attraction']);
  const osmPlaces: Place[] = [];
  for (const hits of osmGroups) {
    for (const h of hits || []) {
      const category = OSM_TO_CATEGORY[h.tag];
      if (!category || CATEGORIES[category].kind !== 'activity' || JUNK.test(h.name) || h.name.length < 3) continue;
      const p = makePlace({ name: h.name, category, lat: h.lat, lon: h.lon, area: h.area, source: 'osm' }, city);
      if (p) osmPlaces.push(p);
    }
  }
  const merged = dedupe([...all, ...osmPlaces]).filter((p) => p.source !== 'osm' || !needsNotability.has(p.category) || p.notable);

  // If that left no green space at all (small town with no Wikipedia coverage), accept the nearest OSM parks.
  if (!merged.some((p) => p.category === 'park' || p.category === 'garden')) {
    merged.push(...dedupe(osmPlaces.filter((p) => (p.category === 'park' || p.category === 'garden') && !INSTITUTIONAL.test(p.name))).slice(0, 5).map((p) => ({ ...p, crowd: 'low' as Level })));
  }

  const missingInterests = wanted.filter((i) => !merged.some((p) => p.interests.includes(i)));
  return { places: merged, sources: [...new Set(merged.map((p) => p.source))], failed, missingInterests };
}

function guessVeg(name: string): Place['veg'] {
  if (VEG_NAME.test(name) && !NONVEG_NAME.test(name)) return 'only';
  if (NONVEG_NAME.test(name)) return 'no';
  return 'unknown';
}

export async function getFoodOptions(city: City, prefs: Prefs, near: { lat: number; lon: number }[]): Promise<OptionsResult> {
  const anchors = (near.length ? near : [city]).slice(0, 3);
  const results = await Promise.all(anchors.map((a) => osmNear(a.lat, a.lon, 1.5, ['amenity:restaurant', 'amenity:cafe', 'amenity:fast_food'], 50)));
  const failed = results.some((r) => !r) ? ['OpenStreetMap'] : [];

  const all: Place[] = [];
  const curated = findCurated(prefs.city) || findCurated(city.name);
  if (curated) all.push(...fromCurated(CURATED[curated.key].rows, city, 'food'));

  for (const hits of results) {
    for (const h of hits || []) {
      const category = OSM_TO_CATEGORY[h.tag];
      if (!category || CATEGORIES[category].kind !== 'food' || JUNK.test(h.name) || INSTITUTIONAL.test(h.name) || h.name.length < 3) continue;
      const base = CATEGORIES[category].cost;
      // The cheap-name hints (darshini, bhavan, tiffin...) only mean something in India.
      const cost = city.cc === 'in' && CHEAP_NAME.test(h.name) ? Math.min(base, 250) : PRICEY_NAME.test(h.name) ? Math.max(base, 1100) : base;
      const p = makePlace({ name: h.name, category, lat: h.lat, lon: h.lon, area: h.area, source: 'osm', veg: guessVeg(h.name), cost: undefined }, city);
      if (p) {
        const price = priceLevel(city.cc, city.name);
        p.cost = Math.round((cost * price.mult) / price.round) * price.round;
        all.push(p);
      }
    }
  }
  const places = dedupe(all);
  return { places, sources: [...new Set(places.map((p) => p.source))], failed, missingInterests: [] };
}

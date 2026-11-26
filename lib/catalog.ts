import type { Level } from './types';

/** What we assume about a kind of place when the data source tells us nothing better. */
export interface Category {
  label: string;
  kind: 'activity' | 'food';
  interests: string[];
  cost: number; // INR per person, metro prices
  duration: number; // minutes
  crowd: Level;
  effort: Level;
  open: number; // minutes from midnight
  close: number;
  indoor: boolean;
  alcohol?: boolean;
  tip?: string;
}

const h = (hours: number) => Math.round(hours * 60);

export const CATEGORIES: Record<string, Category> = {
  park: { label: 'Park', kind: 'activity', interests: ['walks', 'nature', 'photography'], cost: 0, duration: 60, crowd: 'medium', effort: 'low', open: h(6), close: h(19), indoor: false },
  garden: { label: 'Garden', kind: 'activity', interests: ['walks', 'nature', 'photography'], cost: 30, duration: 60, crowd: 'medium', effort: 'low', open: h(6), close: h(19), indoor: false },
  nature_reserve: { label: 'Nature spot', kind: 'activity', interests: ['nature', 'walks', 'adventure'], cost: 50, duration: 120, crowd: 'low', effort: 'high', open: h(6), close: h(18), indoor: false },
  viewpoint: { label: 'Viewpoint', kind: 'activity', interests: ['photography', 'walks', 'nature'], cost: 0, duration: 30, crowd: 'medium', effort: 'medium', open: h(6), close: h(19), indoor: false },
  museum: { label: 'Museum', kind: 'activity', interests: ['history', 'art'], cost: 100, duration: 75, crowd: 'medium', effort: 'low', open: h(10), close: h(18), indoor: true },
  gallery: { label: 'Art gallery', kind: 'activity', interests: ['art'], cost: 0, duration: 45, crowd: 'low', effort: 'low', open: h(11), close: h(19), indoor: true },
  arts_centre: { label: 'Arts centre', kind: 'activity', interests: ['art', 'music'], cost: 0, duration: 60, crowd: 'low', effort: 'low', open: h(10), close: h(20.5), indoor: true, tip: 'Check what is on today before you go.' },
  historic: { label: 'Historic site', kind: 'activity', interests: ['history', 'photography'], cost: 50, duration: 60, crowd: 'medium', effort: 'medium', open: h(9), close: h(18), indoor: false },
  attraction: { label: 'Attraction', kind: 'activity', interests: ['history', 'photography'], cost: 50, duration: 60, crowd: 'high', effort: 'medium', open: h(9), close: h(18), indoor: false },
  music_venue: { label: 'Live music venue', kind: 'activity', interests: ['music', 'nightlife'], cost: 500, duration: 90, crowd: 'medium', effort: 'low', open: h(18), close: h(24), indoor: true, tip: 'Check tonight’s line-up and cover charge before you go.' },
  theatre: { label: 'Performance venue', kind: 'activity', interests: ['music', 'art'], cost: 400, duration: 120, crowd: 'medium', effort: 'low', open: h(17), close: h(23), indoor: true, tip: 'Check the schedule – shows need a ticket and a fixed start time.' },
  music_shop: { label: 'Music shop', kind: 'activity', interests: ['music', 'shopping'], cost: 0, duration: 30, crowd: 'low', effort: 'low', open: h(11), close: h(20.5), indoor: true },
  books: { label: 'Bookshop', kind: 'activity', interests: ['books'], cost: 0, duration: 45, crowd: 'low', effort: 'low', open: h(10.5), close: h(21), indoor: true },
  library: { label: 'Library', kind: 'activity', interests: ['books'], cost: 0, duration: 45, crowd: 'low', effort: 'low', open: h(10), close: h(18), indoor: true },
  mall: { label: 'Mall', kind: 'activity', interests: ['shopping', 'movies'], cost: 0, duration: 75, crowd: 'high', effort: 'low', open: h(11), close: h(22), indoor: true },
  market: { label: 'Market', kind: 'activity', interests: ['shopping', 'photography'], cost: 0, duration: 60, crowd: 'high', effort: 'medium', open: h(10), close: h(21), indoor: false },
  pub: { label: 'Pub / bar', kind: 'activity', interests: ['nightlife', 'music'], cost: 900, duration: 90, crowd: 'high', effort: 'low', open: h(12), close: h(24), indoor: true, alcohol: true },
  nightclub: { label: 'Nightclub', kind: 'activity', interests: ['nightlife', 'music'], cost: 1500, duration: 120, crowd: 'high', effort: 'medium', open: h(21), close: h(25), indoor: true, alcohol: true },
  cinema: { label: 'Cinema', kind: 'activity', interests: ['movies'], cost: 350, duration: 165, crowd: 'medium', effort: 'low', open: h(10), close: h(24), indoor: true, tip: 'Book a seat in advance – Saturday shows fill up.' },
  games: { label: 'Games & arcade', kind: 'activity', interests: ['games'], cost: 500, duration: 60, crowd: 'medium', effort: 'medium', open: h(11), close: h(22), indoor: true },
  worship: { label: 'Place of worship', kind: 'activity', interests: ['spirituality'], cost: 0, duration: 30, crowd: 'high', effort: 'low', open: h(6), close: h(20), indoor: true },
  theme_park: { label: 'Theme park / zoo', kind: 'activity', interests: ['adventure'], cost: 1200, duration: 240, crowd: 'high', effort: 'high', open: h(10), close: h(18), indoor: false },
  restaurant: { label: 'Restaurant', kind: 'food', interests: ['food'], cost: 600, duration: 60, crowd: 'medium', effort: 'low', open: h(11.5), close: h(23), indoor: true },
  cafe: { label: 'Café', kind: 'food', interests: ['food', 'coffee'], cost: 350, duration: 45, crowd: 'medium', effort: 'low', open: h(8), close: h(22), indoor: true },
  fast_food: { label: 'Quick bite', kind: 'food', interests: ['food'], cost: 200, duration: 30, crowd: 'medium', effort: 'low', open: h(8), close: h(22.5), indoor: true },
};

/** OSM `key:value` → our category. */
export const OSM_TO_CATEGORY: Record<string, string> = {
  'leisure:park': 'park', 'leisure:garden': 'garden', 'leisure:nature_reserve': 'nature_reserve',
  'tourism:viewpoint': 'viewpoint', 'tourism:museum': 'museum', 'tourism:gallery': 'gallery',
  'amenity:arts_centre': 'arts_centre', 'historic:monument': 'historic', 'historic:fort': 'historic',
  'historic:castle': 'historic', 'historic:memorial': 'historic', 'tourism:attraction': 'attraction',
  'amenity:music_venue': 'music_venue', 'amenity:theatre': 'theatre', 'shop:music': 'music_shop',
  'shop:musical_instrument': 'music_shop', 'shop:books': 'books', 'amenity:library': 'library',
  'shop:mall': 'mall', 'amenity:marketplace': 'market', 'amenity:pub': 'pub', 'amenity:bar': 'pub',
  'amenity:nightclub': 'nightclub', 'amenity:cinema': 'cinema', 'leisure:bowling_alley': 'games',
  'leisure:amusement_arcade': 'games', 'leisure:escape_game': 'games', 'leisure:trampoline_park': 'games',
  'amenity:place_of_worship': 'worship', 'tourism:theme_park': 'theme_park', 'leisure:water_park': 'theme_park',
  'tourism:zoo': 'theme_park', 'amenity:restaurant': 'restaurant', 'amenity:cafe': 'cafe', 'amenity:fast_food': 'fast_food',
};

/** Which OSM tags to search for each interest. */
export const INTEREST_TAGS: Record<string, string[]> = {
  walks: ['leisure:park', 'leisure:garden'],
  nature: ['leisure:park', 'leisure:garden', 'leisure:nature_reserve', 'tourism:viewpoint'],
  music: ['amenity:music_venue', 'amenity:theatre', 'shop:music', 'shop:musical_instrument', 'amenity:arts_centre'],
  art: ['tourism:gallery', 'tourism:museum', 'amenity:arts_centre'],
  history: ['tourism:museum', 'historic:monument', 'historic:fort', 'historic:castle', 'tourism:attraction'],
  books: ['shop:books', 'amenity:library'],
  shopping: ['shop:mall', 'amenity:marketplace'],
  nightlife: ['amenity:pub', 'amenity:bar', 'amenity:nightclub'],
  movies: ['amenity:cinema'],
  games: ['leisure:bowling_alley', 'leisure:amusement_arcade', 'leisure:escape_game', 'leisure:trampoline_park'],
  spirituality: ['amenity:place_of_worship'],
  adventure: ['tourism:theme_park', 'leisure:water_park', 'tourism:zoo', 'leisure:nature_reserve'],
  photography: ['tourism:viewpoint', 'tourism:attraction', 'leisure:garden'],
};

/** Free-text words → canonical interest. */
export const INTEREST_WORDS: Record<string, string[]> = {
  food: ['food', 'eat', 'eating', 'restaurant', 'cuisine', 'foodie', 'dinner', 'lunch', 'brunch', 'street food', 'dosa', 'biryani'],
  coffee: ['coffee', 'cafe', 'café', 'cafes', 'chai', 'tea'],
  music: ['music', 'concert', 'gig', 'jazz', 'band', 'live music', 'vinyl'],
  walks: ['walk', 'walks', 'walking', 'stroll', 'strolling', 'park', 'parks'],
  nature: ['nature', 'lake', 'garden', 'outdoors', 'outdoor', 'greenery', 'trees', 'birds'],
  art: ['art', 'gallery', 'galleries', 'museum', 'museums', 'culture', 'exhibition'],
  history: ['history', 'heritage', 'monument', 'monuments', 'fort', 'architecture', 'historical'],
  books: ['book', 'books', 'reading', 'bookstore', 'bookshop', 'library'],
  shopping: ['shopping', 'shop', 'market', 'markets', 'mall', 'thrift'],
  nightlife: ['nightlife', 'bar', 'bars', 'pub', 'pubs', 'drinks', 'beer', 'cocktails', 'party', 'clubbing', 'brewery'],
  movies: ['movie', 'movies', 'cinema', 'film', 'films'],
  games: ['games', 'gaming', 'bowling', 'arcade', 'escape room', 'board games'],
  spirituality: ['temple', 'temples', 'spiritual', 'spirituality', 'meditation', 'church', 'mosque'],
  adventure: ['adventure', 'hike', 'hiking', 'trek', 'trekking', 'sports', 'theme park', 'zoo'],
  photography: ['photography', 'photos', 'views', 'sunset', 'viewpoint'],
};

export const CANONICAL_INTERESTS = Object.keys(INTEREST_WORDS);

export function matchInterests(text: string): string[] {
  const t = ` ${text.toLowerCase().replace(/[^a-zé ]+/g, ' ')} `;
  return CANONICAL_INTERESTS.filter((k) => INTEREST_WORDS[k].some((w) => t.includes(` ${w} `)));
}

/** Rough price level per country relative to Indian metro prices, plus the currency symbol to show. */
const EURO = ['de', 'fr', 'es', 'it', 'nl', 'pt', 'ie', 'at', 'be', 'fi', 'gr'];
export function priceLevel(cc: string, cityName: string): { symbol: string; mult: number; round: number; known: boolean } {
  if (cc === 'in') {
    const metro = /bengaluru|bangalore|mumbai|delhi|hyderabad|chennai|pune|kolkata|gurgaon|gurugram|noida/i.test(cityName);
    return { symbol: '₹', mult: metro ? 1 : 0.75, round: 10, known: true };
  }
  if (cc === 'us' || cc === 'ca' || cc === 'au' || cc === 'sg') return { symbol: '$', mult: 0.045, round: 1, known: true };
  if (cc === 'gb') return { symbol: '£', mult: 0.035, round: 1, known: true };
  if (EURO.includes(cc)) return { symbol: '€', mult: 0.035, round: 1, known: true };
  return { symbol: '', mult: 1, round: 10, known: false };
}

export const fmtTime = (min: number) => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`;
};

export function distKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(s));
}

export const normName = (s: string) =>
  s.toLowerCase().replace(/\(.*?\)/g, '').replace(/,.*$/, '').replace(/^the /, '').replace(/[^a-z0-9]+/g, '');

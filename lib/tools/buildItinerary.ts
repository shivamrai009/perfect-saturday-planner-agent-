// Deterministic planning: score candidates against the user's preferences, pick a compact set
// of stops, order them so each one is visited at a sensible hour, and repair a plan that fails validation.
import { CATEGORIES, distKm, fmtTime, priceLevel } from '../catalog';
import type { Check, City, Place, Prefs, Stop } from '../types';

export interface Item { place: Place; dur: number }
export interface Pools { activities: Place[]; foods: Place[] }
export type Scheduled = Omit<Stop, 'reasons' | 'why' | 'tip'>;

const planEnd = (p: Prefs) => p.startMin + p.minutes;
/** Categories that feel like the same outing: two of these in one plan is repetitive. */
const family = (category: string) => (['park', 'garden', 'nature_reserve', 'viewpoint'].includes(category) ? 'green' : ['museum', 'gallery', 'arts_centre'].includes(category) ? 'culture' : ['pub', 'nightclub'].includes(category) ? 'drinks' : category);

/** Why a place must not be used for this user, or null if it is allowed. */
export function hardReason(p: Place, prefs: Prefs): 'crowds' | 'alcohol' | 'mobility' | 'outdoors' | 'diet' | 'budget' | 'hours' | null {
  const cat = CATEGORIES[p.category];
  const f = prefs.flags;
  if (f.avoidCrowds && p.crowd === 'high') return 'crowds';
  if (f.noAlcohol && cat.alcohol) return 'alcohol';
  if (f.lowMobility && p.effort !== 'low') return 'mobility';
  if (f.indoors && !cat.indoor) return 'outdoors';
  if (f.diet && p.kind === 'food' && p.veg === 'no') return 'diet';
  if (p.cost > prefs.budget) return 'budget';
  const overlap = Math.min(cat.close, planEnd(prefs)) - Math.max(cat.open, prefs.startMin);
  if (overlap < Math.min(p.duration, prefs.minutes) * 0.6) return 'hours';
  return null;
}

export function scorePlace(p: Place, prefs: Prefs): number {
  const mood = prefs.mood.toLowerCase();
  let s = 0;
  const matched = prefs.interests.map((int, i) => (p.interests.includes(int) ? Math.max(3, 4 - i * 0.5) : 0)).filter(Boolean);
  s += matched.length ? Math.max(...matched) + 0.5 * (matched.length - 1) : -1;
  if (p.notable) s += 1.5;
  if (p.source === 'curated') s += 0.5;
  if (prefs.energy === 'low') s += p.effort === 'low' ? 1 : p.effort === 'medium' ? -1 : -4;
  if (prefs.energy === 'high' && p.effort === 'high') s += 1;
  if (prefs.flags.avoidCrowds) s += p.crowd === 'low' ? 1.5 : -0.5;
  else if (prefs.energy === 'low' && p.crowd === 'low') s += 0.5;
  if (/fun|lively|celebrat|excit|party/.test(mood) && ['music_venue', 'games', 'cinema', 'arts_centre', 'theatre'].includes(p.category)) s += 1;
  if (/quiet|calm|peace|alone|introvert|slow/.test(mood) && p.crowd === 'low') s += 1;
  if (/romantic|date|anniversary/.test(mood) && ['garden', 'viewpoint', 'park', 'cafe', 'gallery'].includes(p.category)) s += 1;
  // We know the venue exists, not that something is on tonight.
  if (p.source === 'osm' && (p.category === 'theatre' || p.category === 'music_venue')) s -= 0.5;

  if (p.kind === 'food') {
    if (prefs.flags.diet) s += p.veg === 'only' ? 2.5 : p.veg === 'yes' ? 0.5 : -1.5;
    if (prefs.flags.diet === 'vegan' && /vegan/i.test(`${p.name} ${p.note || ''}`)) s += 2;
    if (p.cost > prefs.budget * 0.5) s -= 2;
  }
  return Math.round(s * 100) / 100;
}

export function travel(a: Place, b: Place, prefs: Prefs, city: City) {
  const km = distKm(a, b) * 1.3; // roads are not straight lines
  const walkLimit = prefs.flags.lowMobility ? 0.3 : prefs.energy === 'low' ? 0.8 : 1.2;
  if (km <= walkLimit) return { km, min: Math.max(2, Math.round((km / 4.5) * 60)), mode: 'walk' as const, cost: 0 };
  const price = priceLevel(city.cc, city.name);
  const cost = Math.round(((30 + 15 * km) * price.mult) / price.round) * price.round;
  return { km, min: Math.round(6 + (km / 18) * 60), mode: 'ride' as const, cost };
}

function layout(order: Item[], prefs: Prefs, city: City): { stops: Scheduled[]; penalty: number } {
  let t = prefs.startMin;
  let penalty = 0;
  const stops: Scheduled[] = [];
  order.forEach((item, i) => {
    const leg = i > 0 ? travel(order[i - 1].place, item.place, prefs, city) : { km: 0, min: 0, mode: null, cost: 0 };
    t += leg.min;
    const start = t;
    const end = t + item.dur;
    const cat = CATEGORIES[item.place.category];
    penalty += (Math.max(0, cat.open - start) + Math.max(0, end - cat.close)) * 3 + leg.min;
    // A sit-down meal belongs near lunch or dinner time.
    if (item.place.category === 'restaurant') penalty += Math.min(150, Math.min(Math.abs(start - 13 * 60), Math.abs(start - 20 * 60))) * 0.4;
    if (i > 0 && item.place.kind === 'food' && order[i - 1].place.kind === 'food') penalty += 300;
    stops.push({ place: item.place, start, end, travelMin: leg.min, travelKm: Math.round(leg.km * 10) / 10, travelMode: leg.mode, travelCost: leg.cost });
    t = end;
  });
  return { stops, penalty };
}

/** Try every visiting order (at most 6 stops, so at most 720) and keep the most sensible one. */
export function schedule(items: Item[], prefs: Prefs, city: City): Scheduled[] {
  let best: { stops: Scheduled[]; penalty: number } | null = null;
  const permute = (rest: Item[], acc: Item[]) => {
    if (!rest.length) {
      const candidate = layout(acc, prefs, city);
      if (!best || candidate.penalty < best.penalty) best = candidate;
      return;
    }
    rest.forEach((item, i) => permute([...rest.slice(0, i), ...rest.slice(i + 1)], [...acc, item]));
  };
  permute(items, []);
  return best ? (best as { stops: Scheduled[] }).stops : [];
}

export interface Draft { items: Item[]; pools: Pools; notes: string[]; fallback: string | null }

export function buildItinerary(prefs: Prefs, activities: Place[], foods: Place[], city: City): Draft {
  const notes: string[] = [];
  const scoreAll = (list: Place[]) => list.map((p) => ({ ...p, score: scorePlace(p, prefs) })).sort((a, b) => b.score - a.score);
  const scoredA = scoreAll(activities);
  const scoredF = scoreAll(foods);
  const okA = scoredA.filter((p) => !hardReason(p, prefs));
  const okF = scoredF.filter((p) => !hardReason(p, prefs));

  // Say out loud what was passed over and why: the best-matching well-known place per rejected reason.
  const explain: Record<string, string> = {
    crowds: 'it is usually packed on Saturdays and you asked to avoid crowds',
    hours: `it is not open during your ${fmtTime(prefs.startMin)}–${fmtTime(planEnd(prefs))} window`,
    budget: 'on its own it costs more than your whole budget',
    alcohol: 'it is a drinking venue',
    mobility: 'it involves more walking or climbing than you wanted',
    outdoors: 'it is outdoors and you asked for indoor options',
  };
  const mentioned = new Set<string>();
  for (const p of [...scoredA, ...scoredF]) {
    const reason = hardReason(p, prefs);
    if (!reason || !explain[reason] || mentioned.has(reason) || !p.notable || p.score < 4) continue;
    mentioned.add(reason);
    notes.push(`Skipped ${p.name}, a strong match for your interests, because ${explain[reason]}.`);
    if (mentioned.size >= 2) break;
  }

  const wantsFood = prefs.interests.includes('food') || prefs.interests.includes('coffee');
  const perStop = prefs.energy === 'low' ? 85 : prefs.energy === 'high' ? 60 : 70;
  let nStops = Math.min(6, Math.max(prefs.minutes >= 120 ? 2 : 1, Math.round(prefs.minutes / perStop)));
  let nFood = prefs.minutes < 100 ? (wantsFood ? 1 : 0) : prefs.minutes >= 360 || (prefs.interests.includes('food') && prefs.minutes >= 300) ? 2 : 1;
  nFood = Math.min(nFood, nStops, okF.length);
  if (!okA.length) nStops = Math.min(nStops, nFood);
  const nAct = Math.min(nStops - nFood, okA.length);

  const maxSpread = prefs.energy === 'low' ? 6 : 10;
  // How much each km between stops costs a candidate: more when tired, and more when rides would eat a tight budget.
  const perKm = (prefs.energy === 'low' ? 0.8 : 0.45) + (okF.length && prefs.budget < okF[Math.floor(okF.length / 2)].cost * 2.5 ? 0.4 : 0);
  // Keep enough aside for the food stops before spending on entry fees.
  const cheapestFood = okF.length ? Math.min(...okF.map((p) => p.cost)) : 0;
  const reserve = nFood * Math.max(cheapestFood, Math.min(prefs.budget * 0.3, okF.length ? okF[Math.floor(okF.length / 2)].cost : 0));
  let spent = 0;
  let budgetNote = false;
  const picked: Place[] = [];
  const covered = new Set<string>();
  for (let k = 0; k < nAct; k++) {
    let best: Place | null = null;
    let bestVal = -Infinity;
    for (const p of okA) {
      if (picked.includes(p)) continue;
      const d = picked.length ? distKm(picked[0], p) : 0;
      if (d > maxSpread || picked.some((q) => family(q.category) === family(p.category))) continue;
      if (p.cost > 0 && spent + p.cost > prefs.budget - reserve) {
        if (!budgetNote && p.notable && p.score >= 5) {
          budgetNote = true;
          notes.push(`Passed on ${p.name}: it suits your interests, but its cost would leave too little of your budget for food.`);
        }
        continue;
      }
      const newInterest = prefs.interests.some((i) => p.interests.includes(i) && !covered.has(i));
      const val = p.score - d * perKm - (p.cost / Math.max(prefs.budget, 1)) * 4 + (newInterest ? 2.5 : picked.length ? -2 : 0);
      if (val > bestVal) { bestVal = val; best = p; }
    }
    if (!best) break;
    picked.push(best);
    spent += best.cost;
    prefs.interests.forEach((i) => best!.interests.includes(i) && covered.add(i));
  }

  const centre = picked.length
    ? { lat: picked.reduce((s, p) => s + p.lat, 0) / picked.length, lon: picked.reduce((s, p) => s + p.lon, 0) / picked.length }
    : city;
  const pickedFood: Place[] = [];
  for (let k = 0; k < nFood; k++) {
    let best: Place | null = null;
    let bestVal = -Infinity;
    const affordable = okF.filter((p) => !pickedFood.includes(p) && spent + p.cost <= prefs.budget);
    // Shortlist by straight-line distance, then judge each by the travel time of the full route it would create.
    const nearest = (p: Place) => (picked.length ? Math.min(...picked.map((q) => distKm(q, p))) : distKm(centre, p));
    const shortlist = [...(affordable.length ? affordable : okF.filter((p) => !pickedFood.includes(p)))]
      .sort((a, b) => b.score - nearest(b) * (perKm + 0.4) - (a.score - nearest(a) * (perKm + 0.4)))
      .slice(0, 14);
    const asItem = (place: Place): Item => ({ place, dur: place.duration });
    for (const p of shortlist) {
      const d = nearest(p);
      if (d > maxSpread) continue;
      const route = schedule([...picked, ...pickedFood, p].map(asItem), prefs, city);
      const routeMin = route.reduce((t, s) => t + s.travelMin, 0);
      const isCafe = p.category !== 'restaurant';
      // One proper meal first; a second food stop should be a different kind of place.
      const kindFit = pickedFood.length ? (pickedFood.some((q) => (q.category !== 'restaurant') === isCafe) ? -6 : p.category === 'cafe' ? 1 : -2) : isCafe && prefs.minutes >= 150 ? -1 : 0;
      const val = p.score + 2 - routeMin * (prefs.energy === 'low' ? 0.14 : 0.09) - (p.cost / Math.max(prefs.budget, 1)) * 3 + kindFit + (isCafe && prefs.interests.includes('coffee') ? 2 : 0);
      if (val > bestVal) { bestVal = val; best = p; }
    }
    if (!best) break;
    pickedFood.push(best);
    spent += best.cost;
  }

  if (!okF.length && prefs.minutes >= 100 && scoredF.some((p) => hardReason(p, prefs) === 'budget')) {
    notes.push('Your budget does not cover a sit-down meal at any place I found, so the plan sticks to free stops \u2013 carry a snack or grab street-side tea.');
  }

  // Name any interest the user gave that has places available but did not make it into the plan.
  const left = prefs.interests.filter((i) => i !== 'food' && i !== 'coffee' && !covered.has(i) && okA.some((p) => p.interests.includes(i)));
  if (picked.length && left.length) {
    notes.push(`Your ${Math.round(prefs.minutes / 60)} hours only fit ${picked.length} activit${picked.length === 1 ? 'y' : 'ies'} at a ${prefs.energy === 'low' ? 'relaxed' : 'comfortable'} pace, so I left out ${left.join(' and ')}. Give me more time and I can add ${left.length === 1 ? 'it' : 'them'}.`);
  }

  let fallback: string | null = null;
  if (!picked.length && !pickedFood.length) {
    fallback = 'none';
  } else if (!picked.length && prefs.interests.some((i) => i !== 'food' && i !== 'coffee')) {
    notes.push('I could not find activities that fit your constraints here, so this plan is food-only.');
  }

  return {
    items: [...picked, ...pickedFood].map((place) => ({ place, dur: Math.min(place.duration, Math.max(30, prefs.minutes - 20)) })),
    pools: { activities: okA, foods: okF },
    notes,
    fallback,
  };
}

/** If the draft leaves a lot of the user's window unused, linger longer at each stop rather than finish early. */
export function stretch(items: Item[], stops: Scheduled[], prefs: Prefs): Item[] {
  if (!stops.length) return items;
  const travelMin = stops.reduce((t, s) => t + s.travelMin, 0);
  const total = items.reduce((t, it) => t + it.dur, 0);
  const factor = Math.min(1.4, ((prefs.minutes - travelMin) * 0.95) / total);
  if (factor < 1.1) return items;
  return items.map((it) => ({ ...it, dur: Math.min(Math.floor((it.dur * factor) / 5) * 5, Math.round(it.place.duration * 1.5)) }));
}

/** Generic, place-agnostic stops for when no real place survives the filters. */
export function genericItems(prefs: Prefs, city: City): Item[] {
  const price = priceLevel(city.cc, city.name);
  const base = { lat: city.lat, lon: city.lon, source: 'generic' as const, crowd: 'low' as const, effort: 'low' as const, score: 0 };
  const walk: Place = { ...base, id: 'generic:walk', name: 'A slow walk in the nearest park or lakeside to you', kind: 'activity', category: 'park', cost: 0, duration: 60, interests: ['walks', 'nature'] };
  const snackCost = Math.round((150 * price.mult) / price.round) * price.round;
  const snack: Place = { ...base, id: 'generic:snack', name: 'Tea and a snack at a neighbourhood café you already like', kind: 'food', category: 'cafe', cost: snackCost, duration: 45, interests: ['food', 'coffee'], veg: 'unknown' };
  const items: Item[] = [];
  if (!prefs.flags.indoors) items.push({ place: walk, dur: Math.min(60, prefs.minutes) });
  if (snackCost <= prefs.budget && prefs.minutes >= 90) items.push({ place: snack, dur: 45 });
  if (!items.length) items.push({ place: { ...walk, name: 'A slow, unhurried hour somewhere comfortable close to home' }, dur: Math.min(60, prefs.minutes) });
  return items;
}

/** One repair step for the first failing check. Returns null when nothing more can be done. */
export function repair(items: Item[], stops: Scheduled[], failing: Check, pools: Pools, prefs: Prefs, totalCost: number, city: City): { items: Item[]; note: string } | null {
  const used = new Set(items.map((i) => i.place.id));
  const alternatives = (p: Place) =>
    (p.kind === 'food' ? pools.foods : pools.activities)
      .filter((a) => !used.has(a.id) && distKm(a, p) < 6 && (p.kind !== 'food' || (a.category === 'restaurant') === (p.category === 'restaurant')) && (p.kind === 'food' || a.score >= 3))
      .sort((a, b) => b.score - distKm(b, p) * 0.5 - (a.score - distKm(a, p) * 0.5));
  const swap = (idx: number, alt: Place): Item[] => items.map((it, i) => (i === idx ? { place: alt, dur: alt.duration } : it));
  const drop = (idx: number): Item[] => items.filter((_, i) => i !== idx);
  const indexOf = (stopIdx: number) => items.findIndex((it) => it.place.id === stops[stopIdx].place.id);

  if (failing.name === 'Within budget') {
    const idx = items.reduce((best, it, i) => (it.place.cost > items[best].place.cost ? i : best), 0);
    const cur = items[idx].place;
    if (cur.cost === 0) {
      // Only rides are left to cut: drop the stop that costs the most to reach.
      const far = stops.reduce((b, s, i) => (s.travelCost > stops[b].travelCost ? i : b), 0);
      if (!stops[far].travelCost || items.length < 2) return null;
      // The first stop has no ride of its own, so when stop 2 is the costly leg, drop whichever of the two scores lower.
      const victim = far === 1 && stops[0].place.score < stops[1].place.score ? 0 : far;
      return { items: drop(indexOf(victim)), note: `Dropped ${stops[victim].place.name}: the ride between stops alone would have broken your budget.` };
    }
    // Judge each cheaper alternative by the full cost of the day it would produce, rides included.
    const day = (alt: Place) => {
      const route = schedule(swap(idx, alt), prefs, city);
      return { a: alt, total: route.reduce((t, s) => t + s.place.cost + s.travelCost, 0), travelMin: route.reduce((t, s) => t + s.travelMin, 0) };
    };
    const cheaper = alternatives(cur).filter((a) => a.cost < cur.cost).slice(0, 12).map(day).filter((x) => x.total < totalCost);
    const fits = cheaper.filter((x) => x.total <= prefs.budget).sort((x, y) => y.a.score - y.travelMin * 0.1 - (x.a.score - x.travelMin * 0.1));
    const alt = (fits[0] || cheaper.sort((x, y) => x.total - y.total)[0])?.a;
    if (alt) return { items: swap(idx, alt), note: `Swapped ${cur.name} for ${alt.name}: ${cur.name} suited you a little better, but it pushed the day over budget.` };
    return {
      items: drop(idx),
      note: cur.kind === 'food'
        ? `Your budget does not stretch to a sit-down meal near these stops, so I left ${cur.name} out – carry a snack or grab street-side tea.`
        : `Dropped ${cur.name} to stay within budget.`,
    };
  }

  if (failing.name === 'Fits your time') {
    const over = stops[stops.length - 1].end - planEnd(prefs);
    const total = items.reduce((s, it) => s + it.dur, 0);
    const canTrim = items.every((it) => it.dur * (1 - over / total) >= Math.max(25, it.place.duration * 0.65));
    if (canTrim) {
      const factor = 1 - over / total;
      return { items: items.map((it) => ({ ...it, dur: Math.floor((it.dur * factor) / 5) * 5 })), note: `Shortened each stop a little (about ${Math.ceil(over / items.length)} min) so travel time fits inside your window.` };
    }
    if (items.length === 1) return { items: [{ ...items[0], dur: Math.max(20, prefs.minutes) }], note: '' };
    // Drop the weakest activity; keep the meal unless it is all that is left.
    const acts = items.map((it, i) => ({ it, i })).filter((x) => x.it.place.kind === 'activity');
    const victim = (acts.length > 1 || items.length > acts.length ? acts : items.map((it, i) => ({ it, i }))).sort((a, b) => a.it.place.score - b.it.place.score)[0];
    return { items: drop(victim.i), note: `Dropped ${victim.it.place.name}: fitting it in would have meant rushing everything else.` };
  }

  if (failing.stop != null) {
    const idx = indexOf(failing.stop);
    if (idx < 0) return null;
    const cur = items[idx].place;
    const others = items.filter((_, i) => i !== idx).map((i) => i.place);
    const alt = alternatives(cur).find((a) => failing.name !== 'Sensible travel' || others.every((o) => distKm(a, o) < distKm(cur, o)));
    const why = failing.name === 'Open at that hour' ? 'it would not be open at the time you would get there' : failing.name === 'Sensible travel' ? 'it was too far from the other stops' : `it failed the "${failing.name}" check`;
    if (alt && failing.name !== 'Open at that hour') return { items: swap(idx, alt), note: `Swapped ${cur.name} for ${alt.name} because ${why}.` };
    if (items.length > 1) return { items: drop(idx), note: `Dropped ${cur.name} because ${why}.` };
  }
  return null;
}

import { CATEGORIES, fmtTime } from '../catalog';
import type { Check, Prefs, Totals } from '../types';
import { hardReason, type Scheduled } from './buildItinerary';

/** Independent re-check of the finished schedule. It does not trust the selection step's filters. */
export function validatePlan(stops: Scheduled[], totals: Totals, prefs: Prefs, currency: string): Check[] {
  const checks: Check[] = [];
  const f = prefs.flags;
  const end = prefs.startMin + prefs.minutes;

  checks.push({ name: 'Has at least one stop', ok: stops.length > 0, detail: `${stops.length} stop${stops.length === 1 ? '' : 's'}` });
  if (!stops.length) return checks;

  checks.push({
    name: 'Within budget',
    ok: totals.cost <= prefs.budget,
    detail: `Estimated ${currency}${totals.cost} of ${currency}${prefs.budget}`,
  });

  const last = stops[stops.length - 1].end;
  checks.push({ name: 'Fits your time', ok: last <= end + 5, detail: `Ends ${fmtTime(last)}; your window ends ${fmtTime(end)}` });

  const closed = stops.findIndex((s) => {
    const cat = CATEGORIES[s.place.category];
    return s.place.source !== 'generic' && (s.start < cat.open - 10 || s.end > cat.close + 15);
  });
  checks.push({
    name: 'Open at that hour',
    ok: closed < 0,
    stop: closed < 0 ? undefined : closed,
    detail: closed < 0 ? 'Every stop falls inside typical opening hours for its type' : `${stops[closed].place.name} is unlikely to be open at ${fmtTime(stops[closed].start)}`,
  });

  const maxLeg = prefs.energy === 'low' ? 6 : 9;
  const farIdx = stops.findIndex((s) => s.travelKm > maxLeg);
  const travelMin = stops.reduce((t, s) => t + s.travelMin, 0);
  const tooMuch = travelMin > prefs.minutes * 0.3;
  // When it is the total that is too high, fix the stop with the longest ride.
  const worst = stops.reduce((b, s, i) => (s.travelMin > stops[b].travelMin ? i : b), 0);
  checks.push({
    name: 'Sensible travel',
    ok: farIdx < 0 && !tooMuch,
    stop: farIdx >= 0 ? farIdx : tooMuch ? worst : undefined,
    detail: farIdx >= 0 ? `${stops[farIdx].travelKm} km to ${stops[farIdx].place.name} is too far` : `${travelMin} min of travel in total`,
  });

  if (f.diet) {
    const bad = stops.findIndex((s) => s.place.kind === 'food' && s.place.veg === 'no');
    const unverified = stops.filter((s) => s.place.kind === 'food' && s.place.veg !== 'only' && s.place.veg !== 'no' && s.place.source !== 'generic');
    checks.push({
      name: `Dietary: ${f.diet}`,
      ok: bad < 0,
      stop: bad < 0 ? undefined : bad,
      detail: bad >= 0 ? `${stops[bad].place.name} does not suit a ${f.diet} diet`
        : unverified.length ? `No conflicts, but confirm ${f.diet} options at ${unverified.map((s) => s.place.name).join(', ')}`
        : f.diet === 'vegan' ? 'Food stops are vegetarian kitchens – ask for vegan dishes' : 'Every food stop is a vegetarian kitchen',
    });
  }

  if (f.avoidCrowds) {
    const bad = stops.findIndex((s) => s.place.crowd === 'high');
    checks.push({ name: 'Avoids crowds', ok: bad < 0, stop: bad < 0 ? undefined : bad, detail: bad < 0 ? 'No stop is a known Saturday crowd magnet' : `${stops[bad].place.name} gets very crowded` });
  }

  const other = stops.findIndex((s) => s.place.source !== 'generic' && ['alcohol', 'mobility', 'outdoors'].includes(hardReason(s.place, prefs) || ''));
  if (f.noAlcohol || f.lowMobility || f.indoors) {
    checks.push({ name: 'Other constraints', ok: other < 0, stop: other < 0 ? undefined : other, detail: other < 0 ? 'No drinking venues, long walks or outdoor stops where you ruled them out' : `${stops[other].place.name} breaks one of your constraints` });
  }
  return checks;
}

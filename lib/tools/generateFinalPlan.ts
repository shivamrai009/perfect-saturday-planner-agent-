import { CATEGORIES, fmtTime } from '../catalog';
import { llmJSON } from '../llm';
import type { Prefs, Stop } from '../types';
import type { Scheduled } from './buildItinerary';

/** Facts about why a stop fits. Computed in code so the wording step has nothing to invent. */
function reasonsFor(s: Scheduled, prefs: Prefs, currency: string): string[] {
  const p = s.place;
  const r: string[] = [];
  if (p.source === 'generic') return ['needs no booking and no travel', 'keeps to every constraint you gave', p.cost === 0 ? 'free' : `about ${currency}${p.cost}`];
  const matched = prefs.interests.filter((i) => p.interests.includes(i));
  r.push(matched.length ? `matches your interest in ${matched.join(' and ')}` : 'not one of your listed interests, but it is close to your other stops and adds variety');
  if (p.note) r.push(p.note.charAt(0).toLowerCase() + p.note.slice(1));
  if (prefs.energy === 'low' && p.effort === 'low') r.push('low effort, which suits a tired day');
  if (prefs.flags.avoidCrowds) r.push(p.crowd === 'low' ? 'usually quiet' : 'moderately busy on Saturdays, but not a crowd magnet');
  if (p.kind === 'food' && prefs.flags.diet) {
    r.push(p.veg === 'only' ? (prefs.flags.diet === 'vegan' && !/vegan/i.test(p.note || '') ? 'vegetarian kitchen – ask which dishes are vegan' : `fully ${/vegan/i.test(p.note || '') ? 'vegan' : 'vegetarian'} kitchen`)
      : p.veg === 'yes' ? (prefs.flags.diet === 'vegan' ? 'has vegetarian options, but vegan choices are not confirmed in my data – ask the staff' : 'has vegetarian options')
      :`${prefs.flags.diet} options are not confirmed in my data – check the menu`);
  }
  r.push(p.cost === 0 ? 'free' : `about ${currency}${p.cost} per person`);
  if (s.travelMode) r.push(`${s.travelMin} min ${s.travelMode === 'walk' ? 'walk' : 'ride'} from the previous stop`);
  return r;
}

function tipFor(s: Scheduled): string {
  const p = s.place;
  if (p.source === 'generic') return 'Pick whichever spot is closest – the point is to keep it easy.';
  const catTip = CATEGORIES[p.category].tip;
  if (catTip) return catTip;
  if (p.source === 'curated') return p.kind === 'food' ? 'Prices are a typical per-person spend.' : 'Timings can change – a quick look at Maps before you leave is worth it.';
  return p.kind === 'food' ? 'Price is an estimate for this type of place – check the menu on Maps.' : 'Opening hours are assumed from the type of place – confirm on Maps.';
}

function templateWhy(reasons: string[]): string {
  const [first, ...rest] = reasons;
  const text = [first, ...rest.slice(0, 3)].join('; ');
  return text.charAt(0).toUpperCase() + text.slice(1) + '.';
}

const SYSTEM = `You write the final copy for a personalised Saturday plan. Return JSON only:
{"title": string, "summary": string, "stops": [{"why": string}]}
- "title": up to 8 words, warm, no emoji.
- "summary": 1-2 sentences tying the plan to the user's mood, interests and constraints.
- "stops": one entry per stop, in the same order. "why" is 1-2 sentences explaining why this stop fits THIS user.
Strict rules: use only the facts given for each stop. Do not invent dishes, events, opening hours, prices or history.
If a fact says something is unconfirmed, keep that caveat. Speak to the user as "you". No exclamation marks.`;

export async function generateFinalPlan(scheduled: Scheduled[], prefs: Prefs, cityName: string, currency: string, tradeoffs: string[]) {
  const stops: Stop[] = scheduled.map((s) => {
    const reasons = reasonsFor(s, prefs, currency);
    return { ...s, reasons, why: templateWhy(reasons), tip: tipFor(s) };
  });

  const hours = Math.round((prefs.minutes / 60) * 10) / 10;
  let title = `Your ${hours}-hour Saturday in ${cityName}`;
  const pace = prefs.energy === 'low' ? 'An easy-paced' : prefs.energy === 'high' ? 'A full' : 'A relaxed';
  let summary = `${pace} ${hours}-hour plan around ${prefs.interests.slice(0, 3).join(', ')}${prefs.constraints.length ? `, keeping to: ${prefs.constraints.join(', ')}` : ''}.`;
  let writtenBy: 'llm' | 'template' = 'template';

  const ai = await llmJSON<{ title?: string; summary?: string; stops?: { why?: string }[] }>(
    SYSTEM,
    JSON.stringify({
      user: { city: cityName, mood: prefs.mood, energy: prefs.energy, interests: prefs.interests, constraints: prefs.constraints, budget: `${currency}${prefs.budget}`, hours },
      stops: stops.map((s) => ({ name: s.place.name, type: CATEGORIES[s.place.category].label, time: `${fmtTime(s.start)}–${fmtTime(s.end)}`, facts: s.reasons })),
      tradeoffs,
    }),
    900,
  );
  if (ai && Array.isArray(ai.stops) && ai.stops.length === stops.length && ai.stops.every((s) => typeof s?.why === 'string' && s.why.length > 10)) {
    stops.forEach((s, i) => (s.why = ai.stops![i].why!.trim()));
    if (typeof ai.title === 'string' && ai.title.trim()) title = ai.title.trim();
    if (typeof ai.summary === 'string' && ai.summary.trim()) summary = ai.summary.trim();
    writtenBy = 'llm';
  }
  return { stops, title, summary, writtenBy };
}

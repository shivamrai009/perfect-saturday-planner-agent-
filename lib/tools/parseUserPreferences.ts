import { CANONICAL_INTERESTS, matchInterests } from '../catalog';
import { llmJSON } from '../llm';
import type { Flags, Level, Prefs, Question, RawInput } from '../types';

const KNOWN_CITIES = [
  'bengaluru', 'bangalore', 'mumbai', 'bombay', 'new delhi', 'delhi', 'pune', 'hyderabad', 'chennai', 'kolkata',
  'ahmedabad', 'jaipur', 'kochi', 'goa', 'panaji', 'chandigarh', 'lucknow', 'indore', 'mysuru', 'mysore', 'gurgaon',
  'gurugram', 'noida', 'surat', 'nagpur', 'coimbatore', 'london', 'new york', 'paris', 'berlin', 'singapore',
  'san francisco', 'tokyo', 'dubai', 'amsterdam', 'sydney', 'toronto',
];

export function parseDuration(v: string | number | undefined): number | null {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return v > 0 ? Math.round(v * 60) : null;
  const s = v.toLowerCase();
  if (/full day|whole day|all day|entire day/.test(s)) return 540;
  if (/half (a )?day/.test(s)) return 300;
  let total = 0;
  const hrs = s.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/);
  const mins = s.match(/(\d+)\s*(?:minutes?|mins?|m)\b/);
  if (hrs) total += parseFloat(hrs[1]) * 60;
  if (mins) total += parseInt(mins[1], 10);
  if (!total && /^\s*\d+(\.\d+)?\s*$/.test(s)) total = parseFloat(s) * 60;
  if (!total && /couple of hours/.test(s)) total = 120;
  if (!total && /few hours/.test(s)) total = 180;
  return total > 0 ? Math.round(total) : null;
}

export function parseClock(v: string | undefined): number | null {
  if (!v) return null;
  const s = v.toLowerCase();
  const m = s.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/) || s.match(/\b(\d{1,2}):(\d{2})\b/);
  if (m) {
    let hh = parseInt(m[1], 10);
    const mm = m[2] ? parseInt(m[2], 10) : 0;
    if (m[3] === 'pm' && hh < 12) hh += 12;
    if (m[3] === 'am' && hh === 12) hh = 0;
    if (hh < 24 && mm < 60) return hh * 60 + mm;
  }
  if (/\bmorning\b/.test(s)) return 9 * 60;
  if (/\bafternoon\b/.test(s)) return 13 * 60;
  if (/\bevening\b/.test(s)) return 17 * 60;
  return null;
}

function parseBudget(v: string | number | undefined, freeText = false): number | null {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return v >= 0 ? v : null;
  const s = v.toLowerCase().replace(/,/g, '');
  const num = (x: string, k?: string) => parseFloat(x) * (k ? 1000 : 1);
  if (!freeText) {
    const m = s.match(/(\d+(?:\.\d+)?)\s*(k)?/);
    return m ? num(m[1], m[2]) : null;
  }
  const m =
    s.match(/(?:₹|rs\.?|inr|\$|€|£|budget(?: of| is|:)?|under|within|upto|up to|around|about|roughly|approx\.?|spend)\s*(?:₹|rs\.?|inr|\$)?\s*(\d+(?:\.\d+)?)\s*(k\b)?(?!\s*(?:hours?|hrs?|h\b|pm|am|:))/) ||
    s.match(/(\d+(?:\.\d+)?)\s*(k)?\s*(?:rs\b|rupees|bucks|inr|₹|dollars|euros|pounds)/);
  return m ? num(m[1], m[2]) : null;
}

const list = (v: string[] | string | undefined): string[] =>
  (Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,;\n]/) : []).map((x) => String(x).trim()).filter(Boolean);

function energyFrom(text: string): Level {
  const t = text.toLowerCase();
  if (/tired|exhausted|lazy|drained|low energy|chill|relax|slow|sleepy|burnt? out|hungover|unwind|calm|quiet/.test(t)) return 'low';
  if (/energetic|adventur|active|pumped|excited|hyper|restless/.test(t)) return 'high';
  return 'medium';
}

export function flagsFrom(constraints: string[]): { flags: Flags; unverified: string[] } {
  const flags: Flags = { diet: null, avoidCrowds: false, noAlcohol: false, lowMobility: false, indoors: false };
  const unverified: string[] = [];
  for (const c of constraints) {
    const t = c.toLowerCase();
    let known = false;
    if (/vegan/.test(t)) { flags.diet = 'vegan'; known = true; }
    else if (/\bveg\b|vegetarian|no meat|jain|eggless/.test(t)) {
      flags.diet = flags.diet || 'vegetarian';
      known = !/jain|eggless/.test(t);
    }
    if (/crowd|quiet|busy|packed|peaceful/.test(t)) { flags.avoidCrowds = true; known = true; }
    if (/alcohol|no drink|sober|kid|child|family/.test(t)) { flags.noAlcohol = true; known = !/kid|child|family/.test(t); }
    if (/wheelchair|mobility|no walking|can'?t walk|knee|elderly|senior|stairs/.test(t)) { flags.lowMobility = true; known = !/wheelchair|stairs/.test(t); }
    if (/indoor|rain|\bac\b|air.?con|no sun|heat/.test(t)) { flags.indoors = true; known = true; }
    if (!known) unverified.push(c);
  }
  return { flags, unverified };
}

/** Regex/keyword extraction from free text. Works with no LLM at all. */
function parseTextLocally(text: string): RawInput {
  const lower = text.toLowerCase();
  const out: RawInput = {};
  const city = KNOWN_CITIES.find((c) => new RegExp(`\\b${c}\\b`).test(lower));
  if (city) out.city = city.replace(/\b\w/g, (ch) => ch.toUpperCase());
  else {
    const m = text.match(/\b(?:in|at|around|near|visiting)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/);
    if (m) out.city = m[1];
  }
  const budget = parseBudget(text, true);
  if (budget != null) out.budget = budget;
  const minutes = parseDuration(text);
  if (minutes) out.available_time = `${minutes} minutes`;
  const start = text.match(/(?:from|start(?:ing)?(?: at)?|after|around|by)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm))/i);
  if (start) out.start_time = start[1];
  else if (/\b(morning|afternoon|evening)\b/.test(lower)) out.start_time = lower.match(/\b(morning|afternoon|evening)\b/)![1];
  out.interests = matchInterests(text);
  const constraints: string[] = [];
  if (/vegan/.test(lower)) constraints.push('vegan');
  else if (/\bveg\b|vegetarian/.test(lower)) constraints.push('vegetarian');
  if (/crowd|quiet place|not too busy|peaceful/.test(lower)) constraints.push('avoid crowded places');
  if (/no alcohol|don'?t drink|sober/.test(lower)) constraints.push('no alcohol');
  if (/with (my )?kids|children|toddler/.test(lower)) constraints.push('kid-friendly');
  if (/indoor|raining|rainy/.test(lower)) constraints.push('indoors');
  if (/wheelchair|can'?t walk much|bad knee/.test(lower)) constraints.push('limited mobility');
  out.constraints = constraints;
  out.mood = text.length > 160 ? text.slice(0, 157) + '…' : text;
  return out;
}

const SYSTEM = `You extract structured preferences for planning a Saturday outing. Return JSON only:
{"city": string|null, "budget": number|null, "hours": number|null, "start_time": "HH:MM"|null, "mood": string|null,
 "energy": "low"|"medium"|"high", "interests": string[], "constraints": string[]}
Rules: use null when the user did not say it - never guess a city, budget or duration.
"interests" must only use: ${CANONICAL_INTERESTS.join(', ')}. Include only interests the user actually expressed, in the order they matter to them (e.g. "old architecture" is history, not art).
"constraints" are short phrases such as "vegetarian", "avoid crowded places", "no alcohol", "limited mobility", "indoors".
"mood" is a short phrase in the user's own words. "energy" is inferred from the mood.`;

export type ParseResult =
  | { kind: 'prefs'; prefs: Prefs; usedLLM: boolean }
  | { kind: 'clarify'; questions: Question[]; partial: RawInput; usedLLM: boolean };

export async function parseUserPreferences(raw: RawInput): Promise<ParseResult> {
  let input: RawInput = { ...raw };
  let text = (input.text || '').trim();

  // Reviewers may paste the assignment's JSON straight into the free-text box.
  if (text.startsWith('{')) {
    try {
      input = { ...JSON.parse(text), ...Object.fromEntries(Object.entries(input).filter(([k, v]) => k !== 'text' && v !== '' && v != null)) };
      text = '';
    } catch { /* not JSON, treat as prose */ }
  }

  const local = text ? parseTextLocally(text) : {};
  const everything = [text, input.mood, list(input.interests).join(', '), list(input.constraints).join(', ')].filter(Boolean).join('. ');

  let ai: any = null;
  if (everything.trim()) {
    ai = await llmJSON(SYSTEM, JSON.stringify({ free_text: text || undefined, mood: input.mood, interests: input.interests, constraints: input.constraints }), 400);
  }

  // Precedence: explicit form fields > LLM reading > regex reading.
  const city = String(input.city || ai?.city || local.city || '').trim();
  const budget = parseBudget(input.budget) ?? (typeof ai?.budget === 'number' ? ai.budget : null) ?? parseBudget(local.budget);
  const minutes = parseDuration(input.available_time) ?? (typeof ai?.hours === 'number' && ai.hours > 0 ? Math.round(ai.hours * 60) : null) ?? parseDuration(local.available_time);
  const mood = String(input.mood || ai?.mood || local.mood || '').trim();

  const interests = [
    ...new Set([
      ...list(input.interests).flatMap((i) => { const m = matchInterests(i); return m.length ? m : []; }),
      ...(Array.isArray(ai?.interests) ? ai.interests.filter((i: unknown) => typeof i === 'string' && CANONICAL_INTERESTS.includes(i)) : []),
      ...list(local.interests),
      ...matchInterests(mood),
    ]),
  ];
  const unknownInterests = list(input.interests).filter((i) => matchInterests(i).length === 0);

  const constraints = [...new Set([...list(input.constraints), ...(Array.isArray(ai?.constraints) ? ai.constraints.map(String) : []), ...list(local.constraints)].map((c) => c.trim()).filter(Boolean))];
  // Drop near-duplicates such as "vegetarian" + "Vegetarian food only".
  const deduped = constraints.filter((c, i) => !constraints.some((o, j) => j < i && (o.toLowerCase().includes(c.toLowerCase()) || c.toLowerCase().includes(o.toLowerCase()))));

  const questions: Question[] = [];
  if (!city) questions.push({ field: 'city', question: 'Which city are you in?', placeholder: 'e.g. Bangalore' });
  if (!raw.clarified) {
    if (minutes == null && budget == null)
      questions.push({ field: 'available_time', question: 'How much time do you have? (Add a rough budget too if you have one in mind.)', placeholder: 'e.g. 4 hours, about 1500' });
    else if (!interests.length && !mood)
      questions.push({ field: 'interests', question: 'What sounds good today – food, a walk, music, art, something else?', placeholder: 'e.g. food, walks' });
  }
  if (questions.length) {
    return {
      kind: 'clarify',
      questions: questions.slice(0, 2),
      partial: { city, budget: budget ?? undefined, available_time: minutes ? `${minutes} minutes` : undefined, mood, interests, constraints: deduped, start_time: input.start_time || local.start_time },
      usedLLM: !!ai,
    };
  }

  const assumptions: string[] = [];
  const finalMinutes = Math.min(720, Math.max(60, minutes ?? 240));
  if (minutes == null) assumptions.push('You didn’t say how long you have, so I planned for 4 hours.');
  else if (minutes !== finalMinutes) assumptions.push(`I planned for ${Math.round(finalMinutes / 60)} hours (I handle outings between 1 and 12 hours).`);
  const finalBudget = budget ?? 1500;
  if (budget == null) assumptions.push('You didn’t give a budget, so I assumed 1500 per person.');
  let finalInterests = interests;
  if (!finalInterests.length) {
    finalInterests = ['food', 'walks'];
    assumptions.push('No specific interests given, so I went with an easy mix of a walk and good food.');
  }
  if (unknownInterests.length) assumptions.push(`I don’t have place data for: ${unknownInterests.join(', ')}.`);

  const energy: Level = ['low', 'medium', 'high'].includes(ai?.energy) && mood ? ai.energy : energyFrom(`${mood} ${text}`);
  const { flags, unverified } = flagsFrom(deduped);

  let startMin = parseClock(input.start_time) ?? parseClock(typeof ai?.start_time === 'string' ? ai.start_time : undefined) ?? parseClock(local.start_time);
  if (startMin == null) {
    const evening = finalInterests.some((i) => i === 'music' || i === 'nightlife');
    startMin = finalMinutes <= 300 ? (evening ? 17 * 60 : 16 * 60) : finalMinutes <= 480 ? 11 * 60 : 10 * 60;
    assumptions.push('No start time given, so I picked one that suits the plan.');
  }
  startMin = Math.max(6 * 60, Math.min(startMin, 23.5 * 60 - finalMinutes));

  return {
    kind: 'prefs',
    usedLLM: !!ai,
    prefs: { city, budget: finalBudget, minutes: finalMinutes, startMin, mood, energy, interests: finalInterests, constraints: deduped, flags, assumptions, unverified },
  };
}

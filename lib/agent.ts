// The agent: a code-driven loop over the tools. The LLM reads the request and writes the final
// copy; everything in between (lookup, selection, costing, validation, repair) is deterministic,
// so a plan can never contain a place, price or time the tools did not produce.
import { fmtTime, priceLevel } from './catalog';
import { llmEnabled, llmModel } from './llm';
import { findCurated } from './mockData';
import { geocodeCity } from './sources';
import { buildItinerary, genericItems, repair, schedule, stretch, type Item, type Scheduled } from './tools/buildItinerary';
import { estimateCost } from './tools/estimateCost';
import { generateFinalPlan } from './tools/generateFinalPlan';
import { parseUserPreferences, type ParseResult } from './tools/parseUserPreferences';
import { getActivityOptions, getFoodOptions } from './tools/places';
import { validatePlan } from './tools/validatePlan';
import type { AgentEvent, Check, City, Plan, RawInput, Source, Totals } from './types';

type Emit = (e: AgentEvent) => void;
const SOURCE_NAMES: Record<Source, string> = { osm: 'OpenStreetMap', wikipedia: 'Wikipedia', curated: 'curated list', generic: 'generic fallback' };

export async function runAgent(input: RawInput, emit: Emit): Promise<void> {
  let n = 0;
  /** Run one tool and report it in the trace. The tool returns [result, message, status?]. */
  async function step<T>(tool: string, intro: string, fn: () => Promise<[T, string, ('done' | 'warn')?]> | [T, string, ('done' | 'warn')?]): Promise<T> {
    const id = `s${++n}`;
    const t0 = Date.now();
    emit({ type: 'trace', id, tool, status: 'running', message: intro });
    try {
      const [result, message, status] = await fn();
      emit({ type: 'trace', id, tool, status: status || 'done', message, ms: Date.now() - t0 });
      return result;
    } catch (err) {
      emit({ type: 'trace', id, tool, status: 'error', message: `Failed: ${(err as Error).message}`, ms: Date.now() - t0 });
      throw err;
    }
  }

  // 1. Understand the request
  const parsed = await step<ParseResult>('parseUserPreferences', 'Reading your request…', async () => {
    const r = await parseUserPreferences(input);
    const how = r.usedLLM ? `LLM (${llmModel()})` : llmEnabled() ? 'rules (LLM unavailable)' : 'rules (no LLM key set)';
    if (r.kind === 'clarify') return [r, `Not enough to plan with yet – asking ${r.questions.length} question${r.questions.length > 1 ? 's' : ''}. Parsed by ${how}.`, 'warn'];
    const p = r.prefs;
    return [r, `${p.city} · budget ${p.budget} · ${Math.round(p.minutes / 6) / 10} h from ${fmtTime(p.startMin)} · energy ${p.energy} · interests: ${p.interests.join(', ')} · constraints: ${p.constraints.join(', ') || 'none'}. Parsed by ${how}.`];
  });
  if (parsed.kind === 'clarify') {
    emit({ type: 'clarify', questions: parsed.questions, partial: parsed.partial });
    return;
  }
  const prefs = parsed.prefs;

  // 2. Locate the city
  const city = await step<City | null>('geocodeCity', `Looking up ${prefs.city}…`, async () => {
    const hit = await geocodeCity(prefs.city);
    const curated = findCurated(prefs.city);
    if (hit && hit !== 'notfound') return [hit, `Found ${hit.display} (${hit.lat.toFixed(3)}, ${hit.lon.toFixed(3)}) via OpenStreetMap Nominatim.`];
    if (curated) return [{ name: prefs.city, display: curated.display, lat: curated.lat, lon: curated.lon, cc: 'in' }, 'Geocoder unavailable – using stored coordinates for this city.', 'warn'];
    if (hit === 'notfound') return [null, `No town or city called "${prefs.city}" found.`, 'warn'];
    return [null, 'The geocoding service did not respond and I have no stored data for this city.', 'warn'];
  });
  if (!city) {
    emit({
      type: 'error',
      message: `I couldn’t find a city called "${prefs.city}". Check the spelling, add the country (e.g. "Hampi, India"), or try one of these.`,
      suggestions: ['Bangalore', 'Mumbai', 'Delhi', 'Pune', 'Hyderabad'],
    });
    return;
  }
  const price = priceLevel(city.cc, city.name);
  const currency = price.symbol;

  // 3. Activities
  const acts = await step('getActivityOptions', `Searching for ${prefs.interests.filter((i) => i !== 'food' && i !== 'coffee').join(', ') || 'things to do'} in ${city.name}…`, async () => {
    const r = await getActivityOptions(city, prefs);
    const bySource = r.sources.map((s) => `${r.places.filter((p) => p.source === s).length} from ${SOURCE_NAMES[s]}`).join(', ');
    const warn = r.failed.length ? ` ${r.failed.join(' and ')} did not respond, so I used what was left.` : '';
    const missing = r.missingInterests.length ? ` Nothing found for: ${r.missingInterests.join(', ')}.` : '';
    return [r, `${r.places.length} candidate activities (${bySource || 'none'}).${missing}${warn}`, r.failed.length || !r.places.length ? 'warn' : 'done'];
  });

  // 4. Food, searched around the most promising activities so the day stays compact
  const preview = buildItinerary(prefs, acts.places, [], city);
  const anchors = preview.items.map((i) => i.place);
  const food = await step('getFoodOptions', `Searching for places to eat near ${anchors[0]?.name || city.name}…`, async () => {
    const r = await getFoodOptions(city, prefs, anchors);
    const veg = r.places.filter((p) => p.veg === 'only').length;
    const warn = r.failed.length ? ' OpenStreetMap did not respond, so I used the curated list only.' : '';
    return [r, `${r.places.length} candidate places to eat${prefs.flags.diet ? `, ${veg} of them vegetarian kitchens` : ''}.${warn}`, r.failed.length || !r.places.length ? 'warn' : 'done'];
  });

  // 5. Draft
  const tradeoffs: string[] = [];
  let fallback: string | null = null;
  const draft = await step('buildItinerary', 'Scoring candidates against your mood, interests and constraints…', () => {
    const d = buildItinerary(prefs, acts.places, food.places, city);
    if (d.fallback) {
      return [d, `No real place survived your constraints (${acts.places.length} activities and ${food.places.length} food places considered). Switching to a fallback plan.`, 'warn'];
    }
    return [d, `Kept ${d.pools.activities.length} activities and ${d.pools.foods.length} food places after hard constraints; drafted ${d.items.length} stops: ${d.items.map((i) => i.place.name).join(' → ')}.`];
  });
  tradeoffs.push(...draft.notes);
  let items: Item[] = draft.items;
  if (draft.fallback) {
    items = genericItems(prefs, city);
    fallback = acts.places.length + food.places.length === 0
      ? `I couldn’t reach any place data for ${city.name}, so this is a generic plan you can do anywhere.`
      : `Nothing I found in ${city.name} fits all of your constraints at once, so this is a generic plan. Loosening the budget, time window or a constraint will give you named places.`;
  }
  for (const i of acts.missingInterests) tradeoffs.push(`I found no ${i} spots for ${city.name} in my data, so the plan leans on your other interests.`);

  items = stretch(items, schedule(items, prefs, city), prefs);

  // 6. Cost, validate, repair
  let stops: Scheduled[] = [];
  let totals: Totals = estimateCost([], prefs);
  let checks: Check[] = [];
  for (let round = 1; round <= 5; round++) {
    stops = schedule(items, prefs, city);
    totals = await step('estimateCost', 'Adding up entry fees, food and rides…', () => {
      const t = estimateCost(stops, prefs);
      return [t, `${currency}${t.cost} per person: activities ${currency}${t.activities}, food ${currency}${t.food}, getting around ${currency}${t.transport}.`];
    });
    checks = await step('validatePlan', `Checking the plan against your constraints (round ${round})…`, () => {
      const c = validatePlan(stops, totals, prefs, currency);
      const failed = c.filter((x) => !x.ok);
      return [c, failed.length ? `Failed: ${failed.map((x) => `${x.name} (${x.detail})`).join('; ')}.` : `All ${c.length} checks passed.`, failed.length ? 'warn' : 'done'];
    });
    const failing = checks.find((c) => !c.ok);
    if (!failing || round === 5) break;
    const fix = await step('repairPlan', `Fixing: ${failing.name}…`, () => {
      const r = repair(items, stops, failing, draft.pools, prefs, totals.cost, city);
      return [r, r ? r.note || 'Adjusted timings.' : 'No further fix available – keeping the best version and flagging the issue.', r ? 'done' : 'warn'];
    });
    if (!fix) break;
    // After dropping a stop there is room to linger longer at the ones that remain.
    items = fix.items.length < items.length ? stretch(fix.items, schedule(fix.items, prefs, city), prefs) : fix.items;
    if (fix.note) tradeoffs.push(fix.note);
    if (!items.length) {
      items = genericItems(prefs, city);
      fallback = 'Your constraints ruled out every named place I found, so this is a generic plan.';
    }
  }

  // 7. Write it up
  if (city.cc !== 'in') tradeoffs.push('My price estimates are calibrated for Indian cities and only roughly scaled elsewhere, so treat these costs as ballpark figures.');
  for (const u of prefs.unverified) tradeoffs.push(`I understood "${u}" but have no data to check it against – please verify it yourself.`);
  const final = await step('generateFinalPlan', 'Writing up the plan…', async () => {
    const r = await generateFinalPlan(stops, prefs, city.name, currency, tradeoffs);
    return [r, r.writtenBy === 'llm' ? `Explanations written by ${llmModel()} from the validated facts only.` : `Explanations written from templates (${llmEnabled() ? 'LLM call failed' : 'no LLM key set'}).`, r.writtenBy === 'llm' ? 'done' : 'warn'];
  });

  const plan: Plan = {
    title: final.title,
    summary: final.summary,
    city,
    prefs,
    stops: final.stops,
    totals,
    tradeoffs: [...new Set(tradeoffs)],
    checks,
    sources: [...new Set(final.stops.map((s) => s.place.source))],
    currency,
    fallback,
    writtenBy: final.writtenBy,
  };
  emit({ type: 'plan', plan });
}

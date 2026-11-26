import type { Prefs, Totals } from '../types';
import type { Scheduled } from './buildItinerary';

/** Per-person cost of the plan: entry fees, food, and rides between stops. */
export function estimateCost(stops: Scheduled[], prefs: Prefs): Totals {
  const sum = (kind: 'activity' | 'food') => stops.filter((s) => s.place.kind === kind).reduce((t, s) => t + s.place.cost, 0);
  const activities = sum('activity');
  const food = sum('food');
  const transport = stops.reduce((t, s) => t + s.travelCost, 0);
  const minutes = stops.length ? stops[stops.length - 1].end - stops[0].start : 0;
  return { cost: activities + food + transport, activities, food, transport, minutes, budget: prefs.budget };
}

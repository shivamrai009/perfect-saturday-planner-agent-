export type Level = 'low' | 'medium' | 'high';
export type Diet = 'vegetarian' | 'vegan' | null;
export type Source = 'osm' | 'wikipedia' | 'curated' | 'generic';

export interface RawInput {
  text?: string;
  city?: string;
  budget?: number | string;
  available_time?: string | number;
  start_time?: string;
  mood?: string;
  interests?: string[] | string;
  constraints?: string[] | string;
  /** set when the user has already answered clarifying questions once */
  clarified?: boolean;
}

export interface Flags {
  diet: Diet;
  avoidCrowds: boolean;
  noAlcohol: boolean;
  lowMobility: boolean;
  indoors: boolean;
}

export interface Prefs {
  city: string;
  budget: number;
  minutes: number;
  startMin: number;
  mood: string;
  energy: Level;
  interests: string[];
  constraints: string[];
  flags: Flags;
  /** defaults the agent filled in on the user's behalf */
  assumptions: string[];
  /** constraints the agent understood but cannot check against its data */
  unverified: string[];
}

export interface Question {
  field: 'city' | 'available_time' | 'budget' | 'interests';
  question: string;
  placeholder: string;
}

export interface City {
  name: string;
  display: string;
  lat: number;
  lon: number;
  cc: string;
}

export interface Place {
  id: string;
  name: string;
  kind: 'activity' | 'food';
  category: string;
  lat: number;
  lon: number;
  area?: string;
  source: Source;
  notable?: boolean;
  note?: string;
  cost: number;
  duration: number;
  crowd: Level;
  effort: Level;
  veg?: 'only' | 'yes' | 'unknown' | 'no';
  interests: string[];
  score: number;
}

export interface Stop {
  place: Place;
  start: number;
  end: number;
  travelMin: number;
  travelKm: number;
  travelMode: 'walk' | 'ride' | null;
  travelCost: number;
  reasons: string[];
  why: string;
  tip: string;
}

export interface Check {
  name: string;
  ok: boolean;
  detail: string;
  /** index of the stop to fix, when the check failed on a specific stop */
  stop?: number;
}

export interface Totals {
  cost: number;
  activities: number;
  food: number;
  transport: number;
  minutes: number;
  budget: number;
}

export interface Plan {
  title: string;
  summary: string;
  city: City;
  prefs: Prefs;
  stops: Stop[];
  totals: Totals;
  tradeoffs: string[];
  checks: Check[];
  sources: Source[];
  currency: string;
  fallback: string | null;
  writtenBy: 'llm' | 'template';
}

export type AgentEvent =
  | { type: 'trace'; id: string; tool: string; status: 'running' | 'done' | 'warn' | 'error'; message: string; ms?: number }
  | { type: 'clarify'; questions: Question[]; partial: RawInput }
  | { type: 'plan'; plan: Plan }
  | { type: 'error'; message: string; suggestions?: string[] };

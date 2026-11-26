# Perfect Saturday Planner

An agent that plans a Saturday around your city, budget, time, mood, interests and constraints. It looks up real places, checks its own plan against your constraints, repairs it when a check fails, and shows every step it took.

**Live URL:** https://perfect-saturday-planner-agent.vercel.app/

![The planner showing a 4-hour Bangalore plan for the assignment's example input: cost, time and stop count, then the first stops with why each one fits](docs/screenshot.png)

## Run it

```bash
npm install
cp .env.example .env.local   # optional: add GROQ_API_KEY
npm run dev                  # http://localhost:3000
```

Deploy: import the repo in Vercel and set `GROQ_API_KEY` (free key from console.groq.com). No other configuration is needed. Without a key the app still works; see "LLM use" below.

## How the agent works

`POST /api/plan` streams newline-delimited JSON events (`trace`, `clarify`, `plan`, `error`), which the UI renders live.

| Step | Tool | What it does |
|---|---|---|
| 1 | `parseUserPreferences` | Form fields, free text or pasted JSON → structured preferences. Asks 1–2 clarifying questions if the city is missing or there is too little to plan with. |
| 2 | `geocodeCity` | City → coordinates and country (OpenStreetMap Nominatim). |
| 3 | `getActivityOptions` | Candidate activities for the user's interests. |
| 4 | `getFoodOptions` | Places to eat, searched around the most promising activities so the day stays compact. |
| 5 | `buildItinerary` | Scores candidates on interests, mood/energy, crowds, cost and distance; applies hard constraints; picks stops; tries every visiting order and keeps the one with sensible hours and least travel. |
| 6 | `estimateCost` | Entry fees + food + rides between stops. |
| 7 | `validatePlan` | Independent re-check: budget, time window, opening hours, travel, diet, crowds, other constraints. |
| 8 | `repairPlan` | On a failed check: swap, trim or drop a stop, then go back to step 6 (up to 5 rounds). Each repair becomes a stated trade-off. |
| 9 | `generateFinalPlan` | Writes the title, summary and a "why it fits" per stop. |

Code: [lib/agent.ts](lib/agent.ts) is the loop; each tool is in [lib/tools/](lib/tools/).

## Decisions and trade-offs

- **Code drives the loop; the LLM works at the edges.** The LLM reads the request (step 1) and words the result (step 9). Selection, costing and validation are deterministic. Step 9 is given only validated facts, so the plan cannot contain a place, price or time the tools did not produce. The cost is that the agent is less "autonomous" than an LLM choosing its own tool calls; the gain is that it is fast, cheap, testable and cannot hallucinate a venue.
- **Real data, no API keys.** Places come from OpenStreetMap (via Photon) and Wikipedia's nearby-articles API, merged with a small curated list for five Indian cities ([lib/mockData.ts](lib/mockData.ts)). Wikipedia is used as a "people actually know this place" signal, which filters out the pocket parks OSM is full of. I first planned to use Overpass, but it was refusing requests during development, so it is not used.
- **Curated list is both a quality boost and the fallback.** It has better prices and crowd levels than OSM can give. If the live sources fail, the five curated cities still work; other cities get a clearly labelled generic plan.
- **Estimates are labelled as estimates.** OSM has no prices, opening hours or crowd data that I could rely on, so these are assumed per type of place (a museum closes at 6 pm, a mall is crowded on Saturday) and shown as such. Every stop shows its data source.
- **Unverifiable things are said out loud.** Vegetarian status from OSM is inferred from the name; anything else is marked "not confirmed – check the menu". Constraints the agent understands but cannot check (e.g. wheelchair access) are listed for the user to verify.

## Failure cases handled

| Case | Behaviour |
|---|---|
| Vague input | 1–2 clarifying questions, then plans with stated assumptions |
| Unknown city | Friendly error with suggestions |
| Budget too small for a meal | Free stops only, with the trade-off explained |
| Plan over budget / over time / badly timed | Repair loop, visible in the trace |
| No place survives the constraints | Generic fallback plan, clearly flagged |
| Live data source down | Falls back to what is left; warning in the trace |
| No LLM key, or the LLM call fails | Rule-based parser and templated explanations |

The scenario chips under the form trigger each of these.

## LLM use

Any OpenAI-compatible endpoint; Groq with `openai/gpt-oss-120b` by default (`GROQ_API_KEY`, optional `GROQ_MODEL`, `LLM_BASE_URL`). If the configured model has been retired, the client picks a current one from the provider's model list. The trace shows which model handled each step.

## Known limits

- Prices, opening hours and crowd levels are estimates, tuned for Indian cities and only roughly scaled elsewhere.
- The agent knows a venue exists, not what is on tonight; music and theatre stops say "check the line-up".
- Budget is treated as per person, for one person.
- Curated coordinates are approximate.

Map data © OpenStreetMap contributors.

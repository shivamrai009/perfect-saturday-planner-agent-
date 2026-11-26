'use client';

import { useRef, useState } from 'react';
import { CATEGORIES, fmtTime } from '@/lib/catalog';
import type { AgentEvent, Plan, Question, RawInput, Source } from '@/lib/types';

type TraceRow = Extract<AgentEvent, { type: 'trace' }>;
type Form = { city: string; budget: string; available_time: string; start_time: string; mood: string; interests: string; constraints: string };

const EXAMPLE: Form = {
  city: 'Bangalore',
  budget: '2000',
  available_time: '4 hours',
  start_time: '',
  mood: 'tired but wants to do something fun',
  interests: 'food, music, walks',
  constraints: 'vegetarian, avoid crowded places',
};
const EMPTY: Form = { city: '', budget: '', available_time: '', start_time: '', mood: '', interests: '', constraints: '' };

const PRESETS: { label: string; mode: 'form' | 'text'; form?: Form; text?: string }[] = [
  { label: 'Assignment example', mode: 'form', form: EXAMPLE },
  { label: 'Free text', mode: 'text', text: 'I’m in Mumbai with about 5 hours from 3pm and ₹1500. Feeling calm, want art, a bookshop and good coffee. Vegetarian.' },
  { label: 'Vague (asks questions)', mode: 'text', text: 'Plan something nice for me this Saturday' },
  { label: 'Tiny budget', mode: 'form', form: { ...EXAMPLE, budget: '100' } },
  { label: 'Impossible constraints', mode: 'form', form: { ...EXAMPLE, city: 'Pune', budget: '0', available_time: '1 hour', start_time: '11pm', interests: 'nightlife', constraints: 'no alcohol, indoors' } },
  { label: 'Unknown city', mode: 'form', form: { ...EXAMPLE, city: 'Zzyzxqville' } },
  { label: 'Small town (live data only)', mode: 'form', form: { ...EXAMPLE, city: 'Mysuru', interests: 'history, walks, food', constraints: 'vegetarian' } },
];

const SOURCE_LABEL: Record<Source, string> = { osm: 'OpenStreetMap', wikipedia: 'Wikipedia', curated: 'Curated', generic: 'Fallback' };

export default function Page() {
  const [mode, setMode] = useState<'form' | 'text'>('form');
  const [form, setForm] = useState<Form>(EXAMPLE);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [trace, setTrace] = useState<TraceRow[]>([]);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState<{ message: string; suggestions?: string[] } | null>(null);
  const [clarify, setClarify] = useState<{ questions: Question[]; partial: RawInput } | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const lastPayload = useRef<RawInput>({});

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function run(payload: RawInput) {
    lastPayload.current = payload;
    setBusy(true);
    setTrace([]);
    setPlan(null);
    setError(null);
    setClarify(null);
    setAnswers({});
    try {
      const res = await fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok || !res.body) throw new Error(`Server returned ${res.status}`);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line) as AgentEvent;
          if (ev.type === 'trace') setTrace((rows) => (rows.some((r) => r.id === ev.id) ? rows.map((r) => (r.id === ev.id ? ev : r)) : [...rows, ev]));
          else if (ev.type === 'plan') setPlan(ev.plan);
          else if (ev.type === 'clarify') setClarify(ev);
          else if (ev.type === 'error') setError(ev);
        }
      }
    } catch (e) {
      setError({ message: `Could not reach the planner (${(e as Error).message}). Please try again.` });
    } finally {
      setBusy(false);
    }
  }

  function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (mode === 'text') run({ text });
    else run({ ...form, interests: form.interests, constraints: form.constraints });
  }

  function answerQuestions(e: React.FormEvent) {
    e.preventDefault();
    if (!clarify) return;
    const merged: RawInput = { ...clarify.partial, clarified: true };
    for (const q of clarify.questions) {
      const a = (answers[q.field] || '').trim();
      if (!a) continue;
      // A time answer may also carry a budget ("4 hours, about 1500"), so let the parser read it as text too.
      if (q.field === 'available_time') merged.text = a;
      else (merged as Record<string, unknown>)[q.field] = a;
    }
    run(merged);
  }

  function usePreset(p: (typeof PRESETS)[number]) {
    setMode(p.mode);
    if (p.form) { setForm(p.form); run({ ...p.form }); }
    if (p.text != null) { setText(p.text); run({ text: p.text }); }
  }

  return (
    <main>
      <header>
        <h1>Perfect Saturday Planner</h1>
        <p>Tell me your city, budget, time and mood. An agent looks up real places, checks the plan against your constraints, and shows its work.</p>
      </header>

      <div className="grid">
        <section>
          <form className="card" onSubmit={submit}>
            <div className="tabs" role="tablist">
              <button type="button" className={mode === 'form' ? 'on' : ''} onClick={() => setMode('form')}>Form</button>
              <button type="button" className={mode === 'text' ? 'on' : ''} onClick={() => setMode('text')}>Just describe it</button>
            </div>

            {mode === 'form' ? (
              <>
                <label htmlFor="city">City</label>
                <input id="city" value={form.city} onChange={set('city')} placeholder="Bangalore" />
                <div className="row">
                  <div>
                    <label htmlFor="budget">Budget (per person)</label>
                    <input id="budget" inputMode="numeric" value={form.budget} onChange={set('budget')} placeholder="2000" />
                  </div>
                  <div>
                    <label htmlFor="time">Available time</label>
                    <input id="time" value={form.available_time} onChange={set('available_time')} placeholder="4 hours" />
                  </div>
                </div>
                <label htmlFor="mood">Mood</label>
                <input id="mood" value={form.mood} onChange={set('mood')} placeholder="tired but wants to do something fun" />
                <label htmlFor="interests">Interests (comma separated)</label>
                <input id="interests" value={form.interests} onChange={set('interests')} placeholder="food, music, walks" />
                <label htmlFor="constraints">Constraints (comma separated)</label>
                <input id="constraints" value={form.constraints} onChange={set('constraints')} placeholder="vegetarian, avoid crowded places" />
                <label htmlFor="start">Start time (optional)</label>
                <input id="start" value={form.start_time} onChange={set('start_time')} placeholder="5pm – leave blank and I’ll pick" />
              </>
            ) : (
              <>
                <label htmlFor="text">Describe your Saturday (or paste JSON)</label>
                <textarea id="text" value={text} onChange={(e) => setText(e.target.value)} placeholder="I’m in Pune with 3 hours and ₹800, tired, want a quiet walk and good vegetarian food." />
              </>
            )}

            <button className="primary" disabled={busy}>{busy ? 'Planning…' : 'Plan my Saturday'}</button>
            <div className="hint">Try a scenario:</div>
            <div className="chips">
              {PRESETS.map((p) => (
                <button type="button" key={p.label} className="chip" disabled={busy} onClick={() => usePreset(p)}>{p.label}</button>
              ))}
              <button type="button" className="chip" disabled={busy} onClick={() => { setForm(EMPTY); setText(''); }}>Clear</button>
            </div>
          </form>

          <div className="card">
            <h2>Agent trace</h2>
            {trace.length === 0 ? (
              <div className="empty">Each tool call appears here as it runs.</div>
            ) : (
              <ol className="trace">
                {trace.map((t) => (
                  <li key={t.id}>
                    <span className={`dot ${t.status}`} aria-label={t.status} />
                    <span>
                      <span className="tool">{t.tool}</span>
                      <div className="msg">{t.message}</div>
                    </span>
                    <span className="ms">{t.ms != null ? `${t.ms} ms` : ''}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>

        <section>
          {clarify && (
            <form className="card" onSubmit={answerQuestions}>
              <h2>A quick question before I plan</h2>
              {clarify.questions.map((q) => (
                <div className="q" key={q.field}>
                  <label htmlFor={`q-${q.field}`} style={{ color: 'var(--ink)', fontSize: 15 }}>{q.question}</label>
                  <input id={`q-${q.field}`} autoFocus={q === clarify.questions[0]} placeholder={q.placeholder} value={answers[q.field] || ''} onChange={(e) => setAnswers({ ...answers, [q.field]: e.target.value })} />
                </div>
              ))}
              <button className="primary" disabled={busy}>Continue</button>
            </form>
          )}

          {error && (
            <div className="card">
              <div className="banner bad">{error.message}</div>
              {error.suggestions && (
                <div className="chips">
                  {error.suggestions.map((s) => (
                    <button key={s} className="chip" onClick={() => { const next = { ...lastPayload.current, city: s, text: undefined }; setMode('form'); setForm((f) => ({ ...f, city: s })); run(next); }}>{s}</button>
                  ))}
                </div>
              )}
            </div>
          )}

          {plan && <PlanView plan={plan} />}

          {!plan && !error && !clarify && (
            <div className="card empty">{busy ? 'Working on it – watch the trace.' : 'Your plan will appear here. The form is pre-filled with the assignment’s example – press “Plan my Saturday”.'}</div>
          )}
        </section>
      </div>
    </main>
  );
}

function PlanView({ plan }: { plan: Plan }) {
  const c = plan.currency;
  const mapsUrl = (name: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${plan.city.name}`)}`;
  const hours = Math.round((plan.totals.minutes / 60) * 10) / 10;
  const failed = plan.checks.filter((k) => !k.ok);
  return (
    <>
      <div className="card plan">
        <h3>{plan.title}</h3>
        <p className="summary">{plan.summary}</p>
        {plan.fallback && <div className="banner">{plan.fallback}</div>}
        {failed.length > 0 && <div className="banner bad">I could not fully satisfy: {failed.map((f) => f.detail).join('; ')}.</div>}
        <div className="stats">
          <div className="stat"><b>{c}{plan.totals.cost}</b><span>estimated, of {c}{plan.totals.budget} budget</span></div>
          <div className="stat"><b>{hours} h</b><span>{fmtTime(plan.stops[0]?.start ?? plan.prefs.startMin)} – {fmtTime(plan.stops[plan.stops.length - 1]?.end ?? plan.prefs.startMin)}</span></div>
          <div className="stat"><b>{plan.stops.length}</b><span>stop{plan.stops.length === 1 ? '' : 's'} in {plan.city.name}</span></div>
        </div>

        {plan.stops.map((s, i) => (
          <div className="stop" key={s.place.id}>
            {s.travelMode && (
              <div className="leg">↓ {s.travelMin} min {s.travelMode === 'walk' ? 'walk' : 'ride'} ({s.travelKm} km{s.travelCost ? `, about ${c}${s.travelCost}` : ''})</div>
            )}
            <div className="time"><b>{fmtTime(s.start)}</b>to {fmtTime(s.end)}</div>
            <div>
              <h4>
                {s.place.source === 'generic' ? s.place.name : <a href={mapsUrl(s.place.name)} target="_blank" rel="noreferrer">{s.place.name}</a>}
              </h4>
              <div className="meta">
                <span className="tag">{CATEGORIES[s.place.category]?.label}</span>
                {s.place.area && <span className="tag">{s.place.area}</span>}
                <span className="tag">{s.place.cost ? `~${c}${s.place.cost}` : 'Free'}</span>
                {s.place.source !== 'generic' && <span className="tag">crowd: {s.place.crowd}</span>}
                {s.place.kind === 'food' && s.place.veg === 'only' && <span className="tag">vegetarian kitchen</span>}
                <span className="tag src">{SOURCE_LABEL[s.place.source]}</span>
              </div>
              <p><b>Why it fits:</b> {s.why}</p>
              <p className="tip">{s.tip}</p>
            </div>
          </div>
        ))}
      </div>

      {(plan.tradeoffs.length > 0 || plan.prefs.assumptions.length > 0) && (
        <div className="card">
          {plan.tradeoffs.length > 0 && (
            <>
              <h2>Trade-offs I made</h2>
              <ul className="list">{plan.tradeoffs.map((t) => <li key={t}>{t}</li>)}</ul>
            </>
          )}
          {plan.prefs.assumptions.length > 0 && (
            <>
              <h2 style={{ marginTop: plan.tradeoffs.length ? 16 : 0 }}>Assumptions</h2>
              <ul className="list">{plan.prefs.assumptions.map((t) => <li key={t}>{t}</li>)}</ul>
            </>
          )}
        </div>
      )}

      <div className="card">
        <h2>Checks</h2>
        <ul className="checks">
          {plan.checks.map((k) => (
            <li key={k.name}>
              <span className={k.ok ? 'y' : 'n'}>{k.ok ? '✓' : '✗'}</span>
              <span>{k.name}</span>
              <span className="d">{k.detail}</span>
            </li>
          ))}
        </ul>
        <div className="foot">
          Cost split: activities {c}{plan.totals.activities} · food {c}{plan.totals.food} · getting around {c}{plan.totals.transport}. Prices and opening hours are estimates by type of place, not live data.
          Places from {plan.sources.map((s) => SOURCE_LABEL[s]).join(', ')}. Map data © OpenStreetMap contributors. Explanations written by {plan.writtenBy === 'llm' ? 'an LLM from validated facts' : 'templates (no LLM available)'}.
        </div>
      </div>
    </>
  );
}

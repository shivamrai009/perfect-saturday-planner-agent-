// Minimal OpenAI-compatible chat client (Groq by default). Returns null on any failure so
// every caller can fall back to its deterministic path.
const BASE = (process.env.LLM_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/$/, '');
const key = () => process.env.LLM_API_KEY || process.env.GROQ_API_KEY || '';
let model = process.env.LLM_MODEL || process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
let modelChecked = false;

export const llmEnabled = () => key().length > 0;
export const llmModel = () => model;

// gpt-oss models reason before answering, and those hidden tokens count against max_tokens.
const isReasoning = () => /gpt-oss|qwen3|deepseek-r1/i.test(model);

async function call(system: string, user: string, maxTokens: number): Promise<Response> {
  return fetch(`${BASE}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key()}` },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      max_tokens: isReasoning() ? maxTokens + 1500 : maxTokens,
      ...(/gpt-oss/i.test(model) ? { reasoning_effort: 'low' } : {}),
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
    signal: AbortSignal.timeout(20000),
  });
}

/** If the configured model has been retired, pick a current one from the provider's list. */
async function pickAvailableModel(): Promise<boolean> {
  if (modelChecked) return false;
  modelChecked = true;
  try {
    const res = await fetch(`${BASE}/models`, { headers: { Authorization: `Bearer ${key()}` }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return false;
    const ids: string[] = ((await res.json()).data || []).map((m: { id: string }) => m.id);
    const chat = ids.filter((id) => !/whisper|tts|orpheus|guard|embed|vision|audio|allam/i.test(id));
    const prefs = [/gpt-oss-120b/i, /70b|versatile/i, /gpt-oss/i, /qwen|llama|gemini|gpt/i];
    const next = prefs.map((re) => chat.find((id) => re.test(id))).find(Boolean) || chat[0];
    if (!next || next === model) return false;
    model = next;
    return true;
  } catch {
    return false;
  }
}

export async function llmJSON<T = any>(system: string, user: string, maxTokens = 900): Promise<T | null> {
  if (!llmEnabled()) return null;
  try {
    let res = await call(system, user, maxTokens);
    if ((res.status === 400 || res.status === 404) && (await pickAvailableModel())) res = await call(system, user, maxTokens);
    if (!res.ok) return null;
    const data = await res.json();
    const text: string = data.choices?.[0]?.message?.content || '';
    return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as T;
  } catch {
    return null;
  }
}

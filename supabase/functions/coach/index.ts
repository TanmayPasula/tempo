// Tempo coach: checks who is asking and their daily allowance, then calls Claude with the site's key.
// The browser never sees ANTHROPIC_API_KEY. Engine tools run in the player's browser, not here.
import { createClient } from 'npm:@supabase/supabase-js@2';

const LIMIT = Number(Deno.env.get('COACH_DAILY_LIMIT') ?? '150'); // model calls; one question uses 1 to 6
const MODEL = Deno.env.get('COACH_MODEL') ?? 'claude-haiku-5-5';
const ORIGIN = Deno.env.get('SITE_ORIGIN') ?? '*';
const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) return json({ error: 'not_configured' }, 503);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user) return json({ error: 'sign_in' }, 401);

  const raw = await req.text();
  if (raw.length > 120_000) return json({ error: 'too_long' }, 413);
  let body: { system?: unknown; messages?: unknown; tools?: unknown };
  try { body = JSON.parse(raw); } catch { return json({ error: 'bad_json' }, 400); }
  if (typeof body.system !== 'string' || !Array.isArray(body.messages) || !body.messages.length) return json({ error: 'bad_request' }, 400);

  const { data: used, error } = await admin.rpc('coach_take', { p_user: user.id });
  if (error) return json({ error: 'usage' }, 500);
  if (used > LIMIT) return json({ error: 'daily_limit' }, 429);

  const guard = 'You are the coach inside Tempo, a chess site. Only help with chess and with using Tempo; politely decline anything else.\n\n';
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: MODEL, max_tokens: 1200, system: guard + body.system, messages: body.messages, tools: Array.isArray(body.tools) ? body.tools.slice(0, 5) : undefined }),
  });
  if (!r.ok) { console.error('anthropic', r.status, await r.text()); return json({ error: r.status === 429 ? 'busy' : 'model' }, 502); }
  const out = await r.json();
  return json({ content: out.content, stop_reason: out.stop_reason, left: Math.max(0, LIMIT - used) });
});

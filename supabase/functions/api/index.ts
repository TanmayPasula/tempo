// Tempo's server on Supabase. All the rules are in server/core.ts: this file only says who is asking and passes it on.
// Build it with "npm run build:api". That writes one self-contained file to supabase/functions/api/bundle.js.
import { createClient } from 'npm:@supabase/supabase-js@2';
import postgres from 'npm:postgres@3.4.5';
import { addPlayer, freeName, guestName, handle, type Ctx, type Reply } from '../../../server/core';
import { Refused } from '../../../server/words';
declare const Deno: any; declare const EdgeRuntime: any;
const env = (k: string) => Deno.env.get(k) ?? '', URL_ = env('SUPABASE_URL'), KEY = env('SUPABASE_SERVICE_ROLE_KEY'), ORIGINS = env('SITE_ORIGIN').split(',').map((x: string) => x.trim()).filter(Boolean);
const sql = postgres(env('SUPABASE_DB_URL'), { prepare: false, max: 4, idle_timeout: 20 }), admin = createClient(URL_, KEY, { auth: { persistSession: false } });
const run = (s: any) => async (text: string, args: unknown[] = []) => (await s.unsafe(text, args)) as any[], q = run(sql) as Ctx['q'];
const cors = (o: string) => ({ 'Access-Control-Allow-Origin': !ORIGINS.length || ORIGINS.includes(o) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(o) ? o || '*' : ORIGINS[0], 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' });
const mail = (n: string) => `${n.toLowerCase()}@players.example.com`;
Deno.serve(async (req: Request) => {
  const h = { ...cors(req.headers.get('origin') ?? ''), 'Content-Type': 'application/json' }; if (req.method === 'OPTIONS') return new Response('ok', { headers: h }); if (req.method !== 'POST') return new Response('{}', { status: 405, headers: h });
  const say = (r: Reply & { session?: unknown }) => new Response(JSON.stringify(r), { headers: h }), topics = new Set<string>();
  try {
    const text = await req.text(); if (text.length > 20000) return say({ ok: false, error: 'That is too much at once.' }); const { action, args = {} } = JSON.parse(text);
    const token = (req.headers.get('authorization') ?? '').replace(/^Bearer /, ''), user = token.split('.').length === 3 ? (await admin.auth.getUser(token)).data.user : null;
    const c: Ctx = { q, tx: (f) => sql.begin((t: any) => f(run(t) as Ctx['q'])) as any, uid: user?.id ?? null, now: Date.now(), ping: (t) => { topics.add(t); }, rnd: () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32, fetch };
    const ip = (req.headers.get('x-forwarded-for') ?? 'x').split(',')[0].trim(); let out: Reply & { session?: unknown };
    if (action === '_signup' || action === '_guest') {
      const guest = action === '_guest', max = guest ? 20 : 6, n = (await q<{ n: number }>('select count(*)::int n from tempo.hits where player = $1 and kind = $2 and at > $3', [`ip:${ip}`, action, c.now - 3600000]))[0].n; if (n >= max) throw new Refused('Too many new accounts from here. Try again in an hour.'); await q('insert into tempo.hits (player, kind, at) values ($1,$2,$3)', [`ip:${ip}`, action, c.now]);
      const name = guest ? guestName(c.rnd) : await freeName(c, args.name), password = guest ? crypto.randomUUID() + crypto.randomUUID() : String(args.password ?? ''); if (password.length < 8 || password.length > 72) throw new Refused('Use 8 to 72 characters for the password.');
      const made = await admin.auth.admin.createUser({ email: mail(name), password, email_confirm: true, user_metadata: { name } }); if (made.error || !made.data.user) throw new Refused(/registered|exists/i.test(made.error?.message ?? '') ? 'That name is taken.' : 'That did not work. Try a different name or password.');
      try { await addPlayer(c, made.data.user.id, name, guest); } catch (e) { await admin.auth.admin.deleteUser(made.data.user.id); throw e; }
      const s = await createClient(URL_, env('SUPABASE_ANON_KEY'), { auth: { persistSession: false } }).auth.signInWithPassword({ email: mail(name), password }); out = { ok: true, data: {}, session: s.data.session ? { access_token: s.data.session.access_token, refresh_token: s.data.session.refresh_token } : undefined };
    } else if (action === '_name') { if (!c.uid) throw new Refused('Sign in first.'); if ((await q('select 1 from tempo.players where id = $1', [c.uid])).length) throw new Refused('You already have a name.'); await addPlayer(c, c.uid, await freeName(c, args.name), false); out = { ok: true, data: {} }; }
    else if (action === '_erase') { if (!c.uid) throw new Refused('Sign in first.'); await q('delete from tempo.players where id = $1', [c.uid]); await admin.auth.admin.deleteUser(c.uid); out = { ok: true, data: {} }; }
    else out = await handle(c, String(action), args);
    if (topics.size) { const send = fetch(`${URL_}/realtime/v1/api/broadcast`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [...topics].map((topic) => ({ topic, event: 'ping', payload: {} })) }) }).catch(() => undefined); if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(send); else await send; }
    return say(out);
  } catch (e) { if (!(e instanceof Refused)) console.error(e); return say({ ok: false, error: e instanceof Refused ? e.message : 'Something went wrong on our side. Try again.' }); }
});

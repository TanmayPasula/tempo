// Test mode: the real server code and a real Postgres, running in the browser and shared by all of its windows.
/// <reference lib="webworker" />
import { PGlite } from '@electric-sql/pglite';
import schema from '../../supabase/migrations/0002_online.sql?raw';
import { addPlayer, freeName, guestName, handle, type Ctx, type Reply } from '../../server/core';
import { Refused } from '../../server/words';
import { wrap } from '../../server/pg';
const ports = new Map<MessagePort, { uid: string | null; topics: Set<string>; at: number }>();
const boot = (async () => { const open = async (where?: string) => { const d = new PGlite(where, { relaxedDurability: true }); await d.waitReady; const has = (await d.query("select 1 from information_schema.schemata where schema_name = 'tempo'")).rows.length; if (!has) { await d.exec(schema); await d.exec('create table tempo.logins (player uuid primary key, hash text not null)'); } return d; }; let d: PGlite; try { d = await open('idb://tempo-test'); } catch { d = await open(); } return wrap(d); })();
const ping = (topic: string) => { for (const [p, x] of ports) if (x.topics.has(topic)) p.postMessage({ topic }); };
const hash = async (id: string, pw: string) => { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']), b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(id), iterations: 60000 }, k, 256); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); };
let line: Promise<unknown> = Promise.resolve();
(self as unknown as SharedWorkerGlobalScope).onconnect = (e) => {
  const p = e.ports[0], mine = { uid: null as string | null, topics: new Set<string>(), at: Date.now() }; ports.set(p, mine);
  p.onmessage = (ev) => {
    const m = ev.data; if (m.listen) { mine.topics.add(m.listen); return; } mine.uid = m.uid; mine.at = Date.now();
    line = line.then(async () => {
      const db = await boot, c: Ctx = { ...db, uid: m.uid, now: Date.now(), ping, rnd: Math.random }; let reply: Reply, uid: string | null | undefined;
      try {
        if (m.action === '_signup') { const n = await freeName(c, m.args.name), old = m.uid ? (await c.q('select guest from tempo.players where id = $1', [m.uid]))[0] : null; if (String(m.args.password ?? '').length < 8) throw new Refused('Use at least 8 characters for the password.'); const id = old?.guest ? m.uid : crypto.randomUUID(); if (old?.guest) await c.q('update tempo.players set name = $2, guest = false where id = $1', [id, n]); else await addPlayer(c, id, n, false); await c.q('insert into tempo.logins values ($1, $2)', [id, await hash(id, m.args.password)]); uid = id; reply = { ok: true, data: {} }; }
        else if (m.action === '_login') { const x = (await c.q('select l.* from tempo.logins l join tempo.players p on p.id = l.player where lower(p.name) = lower($1)', [m.args.name]))[0]; if (!x || x.hash !== (await hash(x.player, m.args.password))) throw new Refused('That name and password do not match.'); uid = x.player; reply = { ok: true, data: {} }; }
        else if (m.action === '_guest') { const id = crypto.randomUUID(); await addPlayer(c, id, guestName(Math.random), true); uid = id; reply = { ok: true, data: {} }; }
        else if (m.action === '_back') { const busy = [...ports.entries()].some(([q, x]) => q !== p && x.uid === m.args.uid && Date.now() - x.at < 50000), there = (await c.q('select 1 from tempo.players where id::text = $1', [m.args.uid])).length > 0; if (!busy && there) uid = m.args.uid; reply = { ok: true, data: {} }; }
        else if (m.action === '_logout') { uid = null; reply = { ok: true, data: {} }; }
        else if (m.action === '_erase') { await c.q('delete from tempo.players where id = $1', [m.uid]); uid = null; reply = { ok: true, data: {} }; }
        else reply = await handle(c, m.action, m.args);
      } catch (x) { reply = { ok: false, error: x instanceof Refused ? x.message : 'Something went wrong. Try again.' }; if (!(x instanceof Refused)) console.error(x); }
      if (uid !== undefined) mine.uid = uid; p.postMessage({ id: m.id, reply, ...(uid !== undefined ? { uid } : {}) });
    });
  }; p.start();
};

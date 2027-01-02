// Trading: two people lay things on one table, both say yes to exactly what lies there, and it changes hands.
//
//   POST /trade/<id>          { op, … } signed like a knock on a door (garden-door/v1|/trade/<id>|…). Each answers with the table
//                             as the one who asked sees it:
//     open { card, with }     lay a new table (with: the key of the one person it is for, or '' for whoever has the link first)
//     look                    the table as it is; someone who isn't sitting at it only hears who laid it
//     sit { card }            take the other seat
//     offer { rev, things, coins }   what you would give. Any change takes back both yeses
//     yes { rev }             yes to the table as it was at `rev`. The second yes makes the trade, in one write
//     no                      take your yes back
//     off                     put the table away (until both have said yes)
//     got                     your browser has written the trade down
//   GET  /trade/<id>/live?k=<ticket>   a socket that says only "look again", and whether the other one is here
//
// What people own is kept in their own browsers (ui/garden-coins.js), not here. Before someone says yes, their browser sets
// aside what they are giving, and it lets go of that only when this table says the trade was made or put away. So a line
// that drops at any moment can neither lose a thing nor leave it in two places: the browser asks again and hears the same.
// A table keeps two keys, two public cards, ids of decorations and a number of coins: no words. It is gone after a week if
// nothing came of it, a month after both have written it down, or after a year.
import { DurableObject } from 'cloudflare:workers';

export const TRADE = /^[a-z0-9]{16,24}$/;
const PUB = /^[A-Za-z0-9_-]{43}$/, THING = /^den-[a-z0-9-]{1,48}$/, THINGS = 12, COINS = 500, DAY = 864e5, WEEK = 7 * DAY;
const PAUSE = 1500; // (after a change, a yes waits this long, so nobody says yes to something that changed under their finger)
const ticket = () => crypto.randomUUID().replace(/-/g, '');

/** An offer with only what may be in one, or null. */
export function offerOf(x) {
  const things = Array.isArray(x?.things) ? [...new Set(x.things)] : null, coins = x?.coins ?? 0;
  if (!things || things.length > THINGS || things.length !== x.things.length || !things.every((t) => typeof t === 'string' && THING.test(t))) return null;
  return Number.isInteger(coins) && coins >= 0 && coins <= COINS ? { things: things.sort(), coins } : null;
}
const bare = (o) => !o.things.length && !o.coins;
const other = (side) => (side === 'a' ? 'b' : 'a');

export class Table extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  here() { return new Set(this.ctx.getWebSockets().map((ws) => ws.deserializeAttachment()?.side)); }
  /** The table as `side` sees it. */
  view(t, side) {
    const me = t[side], them = t[other(side)];
    return {
      id: t.id, phase: t.phase, rev: t.rev, now: Date.now(), made: t.made, changed: t.changed, ends: t.at + WEEK, k: me.k, with: t.with, off: t.off ? (t.off === side ? 'you' : 'them') : '', done: t.done || 0,
      you: { offer: me.offer, yes: me.yes, got: !!me.got },
      them: them ? { pub: them.pub, card: them.card, offer: them.offer, yes: them.yes, here: this.here().has(other(side)) } : null,
    };
  }
  /** One request at a time: nothing here waits between reading the table and writing it. Answers { status, body, tell }. */
  async act(id, pub, data, card) {
    const s = this.ctx.storage, now = Date.now(), t = (await s.get('t')) || null, no = (status, error, more = {}) => ({ status, body: { error, ...more } });
    const keep = async () => { t.at = now; await s.put('t', t); await s.setAlarm(t.phase === 'done' ? now + (t.a.got && t.b.got ? 30 : 365) * DAY : now + WEEK); };
    const seat = (p) => ({ pub: p, card, offer: { things: [], coins: 0 }, yes: false, k: ticket() });
    if (data.op === 'open') {
      if (t) return t.a.pub === pub ? { status: 200, body: this.view(t, 'a') } : no(409, 'taken');
      if (!card) return no(400, 'card');
      const to = data.with || '';
      if (to && (!PUB.test(to) || to === pub)) return no(400, 'who');
      const n = { id, phase: 'open', rev: 1, made: now, changed: now, at: now, with: to, a: seat(pub), b: null };
      await s.put('t', n); await s.setAlarm(now + WEEK);
      return { status: 200, body: this.view(n, 'a'), ring: to };
    }
    if (!t) return no(404, 'gone');
    const side = t.a.pub === pub ? 'a' : t.b?.pub === pub ? 'b' : '';
    if (!side) {
      if (t.b || (t.with && t.with !== pub)) return no(403, 'taken');
      if (t.phase !== 'open') return no(404, 'gone');
      if (data.op === 'look') return { status: 200, body: { id, phase: 'seat', from: { pub: t.a.pub, card: t.a.card } } };
      if (data.op === 'off') { t.phase = 'off'; t.off = 'b'; await keep(); this.tell(); return { status: 200, body: { id, phase: 'off', off: 'you' } }; } // (not now, thank you)
      if (data.op !== 'sit') return no(403, 'sit');
      if (!card) return no(400, 'card');
      t.b = seat(pub); await keep(); this.tell();
      return { status: 200, body: this.view(t, 'b') };
    }
    const me = t[side], them = t[other(side)], ok = (ring = '') => ({ status: 200, body: this.view(t, side), ring });
    if (data.op === 'look' || data.op === 'sit' || data.op === 'open') return ok();
    if (data.op === 'got') {
      if (t.phase === 'done' && !me.got) { me.got = true; await keep(); }
      return ok();
    }
    if (t.phase !== 'open') return data.op === 'no' || data.op === 'off' ? ok() : no(409, 'over', { table: this.view(t, side) });
    switch (data.op) {
      case 'offer': {
        const offer = offerOf(data);
        if (!offer) return no(400, 'offer');
        if (data.rev !== undefined && me.yes && data.rev !== t.rev) return no(409, 'changed', { table: this.view(t, side) });
        if (JSON.stringify(offer) === JSON.stringify(me.offer)) return ok();
        me.offer = offer; me.yes = false; if (them) them.yes = false;
        t.rev++; t.changed = now; await keep(); this.tell();
        return ok();
      }
      case 'yes': {
        if (!them) return no(409, 'alone', { table: this.view(t, side) });
        if (data.rev !== t.rev) return no(409, 'changed', { table: this.view(t, side) });
        if (bare(me.offer) && bare(them.offer)) return no(400, 'empty');
        if (now - t.changed < PAUSE) return no(425, 'wait', { table: this.view(t, side) });
        if (me.yes) return ok();
        me.yes = true;
        if (them.yes) { t.phase = 'done'; t.done = now; }
        await keep(); this.tell();
        return ok(this.here().has(other(side)) ? '' : them.pub);
      }
      case 'no': if (me.yes) { me.yes = false; await keep(); this.tell(); } return ok();
      case 'off': t.phase = 'off'; t.off = side; me.yes = false; if (them) them.yes = false; await keep(); this.tell(); return ok();
    }
    return no(400, 'what');
  }
  tell() { const text = JSON.stringify({ t: 'look' }); for (const ws of this.ctx.getWebSockets()) try { ws.send(text); } catch { /* gone */ } }
  async fetch(request) {
    const t = await this.ctx.storage.get('t'), k = new URL(request.url).searchParams.get('k') || '', side = t && (t.a.k === k ? 'a' : t.b?.k === k ? 'b' : '');
    if (!side) return new Response('no', { status: 403 });
    const [client, server] = Object.values(new WebSocketPair());
    for (const ws of this.ctx.getWebSockets(side).slice(0, -2)) ws.close(4001, 'many'); // (someone's own few tabs)
    this.ctx.acceptWebSocket(server, [side]); server.serializeAttachment({ side });
    this.tell();
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage() {}
  webSocketClose(ws) { try { ws.close(); } catch { /* closed already */ } ws.serializeAttachment({}); this.tell(); }
  async alarm() { for (const ws of this.ctx.getWebSockets()) ws.close(4000, 'over'); await this.ctx.storage.deleteAll(); }
}

/** The requests. `tools` are index.js's own. */
export async function trades(request, env, url, cors, { json, signed, cardOf, door, ring }) {
  if (!cors['access-control-allow-origin']) return json({ error: 'this page may not trade' }, 403);
  const m = url.pathname.match(/^\/trade\/([a-z0-9]{16,24})(\/live)?$/);
  if (!m) return json({ error: 'not here' }, 404, cors);
  const table = env.TABLES.get(env.TABLES.idFromName(m[1]));
  if (m[2]) return request.headers.get('Upgrade') === 'websocket' ? table.fetch(request) : json({ error: 'a table is watched with a WebSocket' }, 426, cors);
  if (request.method !== 'POST') return json({ error: 'not here' }, 405, cors);
  let body;
  try { body = JSON.parse(await request.text()); } catch { return json({ error: 'not json' }, 400, cors); }
  const signer = await signed(body, url.pathname);
  if (!signer) return json({ error: 'not signed' }, 401, cors);
  const { data, pub } = signer, card = data.card ? cardOf(data.card, typeof data.card.id === 'string' ? data.card.id : 'Visitor') : null;
  if (card?.ai) return json({ error: 'card' }, 400, cors);
  const r = await table.act(m[1], pub, data, card);
  // (the other person hears about it at their door, and by their Garden Bell when the two are friends and they asked to be rung)
  if (r.ring) {
    const me = card || { name: 'A friend' };
    await door(env, r.ring, { op: 'knock', from: pub, kind: 'trade', handle: '', card: me, trade: m[1] });
    if ((await door(env, r.ring, { op: 'isfriend', from: pub })).body.friend) await ring({ to: r.ring, from: me.name || me.id || 'A friend', pub, trade: m[1] });
  }
  return json(r.body, r.status, { ...cors, 'cache-control': 'no-store' });
}

# Garden rooms

The small server that lets people walk the 3D Garden together. One Cloudflare Durable Object per place (and per
private circle), on the Workers free plan. It keeps no accounts, no history and no messages: it checks that each visitor
signs a fresh challenge with their Garden key (so nobody can use someone else's Garden ID), then passes between the
people in the room where everyone is, waves and bows, short messages, and the Sun Terrace's shared practice.

- `src/index.js`: the Worker and the `Room` class. Rooms hibernate when quiet, so an empty Garden costs nothing.
- `test/rooms.test.mjs`: pretend visitors. `npm install`, `npm run dev` in one terminal, `npm test` in another.
- `wrangler.jsonc`: the name, the pages allowed to open rooms (`ALLOWED_ORIGINS`) and the room size (`ROOM_SIZE`).
- Deploys from `.github/workflows/together.yml` once the repository has the secrets `CLOUDFLARE_API_TOKEN` and
  `CLOUDFLARE_ACCOUNT_ID`.

## Messages

Server to visitor: `challenge`, `welcome` (who is here and any practice under way), `join`, `leave`, `m` (movement),
`e` (a gesture), `c` (a message), `card`, `flow`, `full`, `moved`, `slow`, `err`.
Visitor to server: `hello` (public key, signature of `garden-together/v1|<room>|<nonce>`, public card, blocked keys),
`m`, `e`, `c`, `card`, `block`, `flow` (`start`, `pause`, `resume`, `seek`, `stop`; only the leader may change a running
one), `bye`, and the text `ping` (answered with `pong` without waking the room).

Free plan allowance (December 2026): 100,000 requests and 13,000 GB-s a day; incoming WebSocket messages count 20 to a
request and outgoing ones are free. Ten people together for an hour, at eight movement messages a second each, is about
14,000 requests.

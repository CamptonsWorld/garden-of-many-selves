# The team's test site

Everything on `dev`, at **https://garden-test.lensdesktop.workers.dev**, so the team can try it on their own phones and computers before a release.
It goes up again by itself a few minutes after every change to `dev` (`.github/workflows/test-site.yml`).

- **Nothing is shared with the live Garden.** It has its own rooms (`garden-together-test`), its own desk (`garden-desk-test`) and its own site
  (`garden-test`), each with storage of its own. Names, friends, chats, coins and answers made here stay here, and may be cleared at any time.
  Join again on it with a name: a browser keeps the two Gardens apart.
- **Who can open it:** people with the password in the repository secret `TEST_SITE_PASSWORD` (20 letters or more). Until that is set, anyone with the
  address. The password guards the pages. Pictures, sound and code are reachable without it, and they are public in this repository anyway.
- **The test desk** is at https://garden-desk-test.lensdesktop.workers.dev. The same password is its setup code, and works once: whoever uses it first is
  its first admin, and gives the others access from Team.
- Every page carries a red *Test site* mark and asks search engines to stay away.
- **Cost:** none. Pages, rooms and the desk count towards the same free daily allowance as the live rooms (100,000 requests), so don't use it for crowds or load tests.
  Everything else it serves is free and uncounted.

`build.mjs` makes the copy in `.test-site/`: it changes every live address to the test's, and stops if one is left. A new server or address on the live
site needs a line in its `SWAPS`. To change the password, change the secret and run the workflow again; everyone is asked for it once more.

## On your own computer

`npm ci` in `server/` and in `desk/`, `node tools/test-site/build.mjs`, then `tools/test-site/wrangler-local.sh` (add `GATE_WORD=...` for a password). Start Chromium with
`--ignore-certificate-errors --host-resolver-rules="MAP garden-together-test.lensdesktop.workers.dev 127.0.0.1:8787,MAP garden-desk-test.lensdesktop.workers.dev 127.0.0.1:8788,MAP garden-test.lensdesktop.workers.dev 127.0.0.1:8789"`
and open the test site's address.

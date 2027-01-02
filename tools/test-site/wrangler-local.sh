#!/bin/sh
# The whole test copy on this computer: rooms 8787, desk 8788, site 8789, over https. First: build.mjs, and npm ci in server/ and desk/.
# A browser started with the rules in README.md then meets it at its real addresses.
cd "$(dirname "$0")/../.." || exit 1
W=$PWD/server/node_modules/.bin/wrangler
(cd .test-site/server && exec "$W" dev --port 8787 --local-protocol https --inspector-port 9331 "$@") &
(cd .test-site/desk && exec "$W" dev --local --port 8788 --local-protocol https --inspector-port 9332 --var SETUP_CODE:local-setup-code-for-tests --var AI_TEST:1) &
(cd .test-site/gate && exec "$W" dev --port 8789 --local-protocol https --inspector-port 9333 ${GATE_WORD:+--var TEST_SITE_PASSWORD:$GATE_WORD}) &
wait

#!/bin/sh
# Build the backend and export both Workers to backend/edge: storage (Snapback 7) and feed.
# SB7 is the sb7 command from a prepared Snapback 7 checkout. Nothing is deployed.
set -eu
cd "$(dirname "$0")/../backend"
: "${SB7:?Set SB7 to the sb7 command}"
[ ! -e edge ] || { echo "backend/edge exists. An export is a deployment's identity: move it aside to start a new one." >&2; exit 1; }
"$SB7" --project . build > /dev/null
"$SB7" --project . cloudflare --out edge --bindings --public-reads > /dev/null
node -e '
const { services } = JSON.parse(require("fs").readFileSync("edge/deployment.json", "utf8"));
const port = services.find(s => s.binding === "SB7_SERVICE_fetcher");
require("fs").mkdirSync("edge/feed");
require("fs").writeFileSync("edge/feed/wrangler.jsonc", JSON.stringify({
  name: "allaboard-feed", main: "../../feed/worker.ts", compatibility_date: "2026-07-01",
  triggers: { crons: ["* * * * *"] },
  services: [port, { binding: "STORAGE", service: port.service }],
  vars: {
    FEED_URL: "https://api.511.org/transit/StopMonitoring?agency=CT&format=json&api_key=",
  },
}, null, 2) + "\n");'
echo "Exported backend/edge and backend/edge/feed. FEED_KEY (from 511.org/open-data/token) goes in backend/edge/feed/.dev.vars."

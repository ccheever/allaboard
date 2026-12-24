# All Aboard

The next Caltrains from wherever you are, whenever you check. It opens on the nearest station
with the next trains each way, how late they are, and every stop they make.

Built with [Exact](https://github.com/expo/exact), for the web and iOS. Live times come from
511.org through a Snapback 7 backend. Without them the app shows the timetable and says so.

| | |
|---|---|
| `app.contract` | The screens |
| `app.ts` | Which trains are next, from the time, the place and the live feed |
| `schedule.ts` | Caltrain's timetable, written by `tools/schedule.py` |
| `modules/location/` | Location for web and iOS, which Exact does not supply |
| `backend/app.sb` | The stored snapshot: only the fetcher writes, anyone reads |
| `backend/feed/` | The Worker that polls 511 each minute and serves `/live` |

## Run it

```sh
exact dev web                 # needs the exact CLI
exact test                    # the screens
bun test app.test.ts          # the timetable
```

For the iOS Simulator, build from an Exact clone, because `exact build ios` cannot yet
combine the app's Swift module with an image:

```sh
cargo run --locked --release -p exact-apple-tool -- build simulator --app ../allaboard/app.contract core
```

`LIVE_URL` in `.env` says where live times come from.

## Run the backend

Get a free key at <https://511.org/open-data/token>. Then, with Node, Bun, Wrangler and a
prepared Snapback 7 checkout:

```sh
SB7=path/to/snapback7/sb7 tools/backend.sh     # builds and exports; deploys nothing
bun test backend
cd backend/edge && node admin.mjs init
wrangler dev --local --port 18787              # storage; leave it running
for step in plan activate verify; do node --env-file=.dev.vars admin.mjs $step http://127.0.0.1:18787; done
cd feed && echo 'FEED_KEY=…' > .dev.vars
wrangler dev --local --test-scheduled --port 18788 --inspector-port 19231
curl 'http://127.0.0.1:18788/__scheduled?cron=*+*+*+*+*'   # one poll; cron does not fire locally
```

## When Caltrain changes the timetable

This one ends 2027-01-31, after which the app shows no trains and says why. Run
`tools/schedule.py` to fetch the next one, then `bun test app.test.ts`.

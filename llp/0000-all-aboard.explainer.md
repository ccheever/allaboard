# LLP 0000: All Aboard

**Type:** Explainer
**Role:** Root
**Status:** Draft
**Systems:** app, schedule data, live times
**Author:** Charlie Cheever / Claude
**Date:** 2026-12-23

## What All Aboard is

[confirmed] Charlie Cheever, 2026-12-23: an app that shows which Caltrains are next from
wherever you are, whenever you check. Its main purposes are, first, to be a test app for
Exact and, second, to be useful.

[confirmed] Charlie Cheever, 2026-12-23: it is built with Exact, and shows live times from
the first version. [observed] Exact is developed at `github.com/expo/exact`; `expo/exact3` is
archived.

[confirmed] Charlie Cheever, 2026-12-23: the backend is Snapback 7. [observed] It is an
experimental TypeScript backend in the `snapback7/` directory of `github.com/expo/snapback6`.

[inferred] "Wherever you are" means the nearest station, found from the device's location,
with a way to pick a station by hand when location is off or wrong. "Whenever you check"
means the answer must also be right late at night, on weekends, and on holidays, when the
next train may be tomorrow's.

## Where the times come from

[observed] Caltrain's schedule is published as a GTFS zip that downloads without a key:
`https://data.trilliumtransit.com/gtfs/caltrain-ca-us/caltrain-ca-us.zip`. As fetched on
2026-12-23:

- It was published 2026-11-13 and **expires 2027-01-31**, so the app needs a way to pick
  up the next schedule, and must say so rather than guess once its data has run out.
- `calendar_dates.txt` holds the holiday exceptions. 2026-12-24 runs a separate modified
  service and 2026-12-25 runs the weekend schedule, so weekday alone gives wrong answers.
- Times are in `America/Los_Angeles`, whatever the device's time zone.

[observed] The feed's own real-time link covers service alerts only. Live predictions come
from 511.org's API, which answers 401 without a key. A key cannot ship inside a client, so
live delays need a small server in between.

[observed] 511 allows a key 60 requests an hour, so one Worker polls each minute for everyone.
On 2026-12-23 its reply listed trains that had no vehicle yet, repeating their timetable and
marked `Monitored`. The app counts a train as live only once it has a vehicle.

[observed] A Snapback 7 client made with `connect` cannot run inside a Cloudflare Worker at
`574a7265`, so the feed Worker reads storage over a service binding. The app reads the Worker's
plain `/live`, which Exact can declare as a source on every platform.

## What building it found in Exact

[observed] On 2026-12-23:

- The iOS engine did not compile, in two places: a site passed with its kind in `tab_bar.rs`, fixed
  by expo/exact#9638, and a macOS table named in iOS development hosts, for which expo/exact#9646
  is open. The CLI did not compile at `36e3429058` and does at `d8bce9f1ed`.
- There was no location package, so the app carried its own module. `@exact/location` came out of
  that on 2026-12-24 and replaced it.
- `exact build ios` cannot link an app's Swift module when the app also has an `image`, here the
  search symbol, or custom fonts or gestures. The app builds from an Exact clone with
  `exact-apple-tool build simulator --app <app.contract> core`.
- `exact check ios` passes app logic that the native build then refuses: `list[i]` with a
  computed `i`. The check reads only the entry's grants, by design, so that it needs no
  TypeScript tools. `exact test` catches it.
- The web refuses `a[b][c]` with a message about "non-array values", which it is not.

## Relation to earlier work

[observed] `expo-jam-allaboard` built this idea across several backends and UI stacks. Its
schedule is synthetic: six repeating service patterns and recorded delays. Its interaction
ideas are worth borrowing; its data is not.

[confirmed] Charlie Cheever, 2026-12-24: Snapback 7 has its own Caltrain app, Next Train. The two
stay separate, as different attempts at the same thing that will teach different things.

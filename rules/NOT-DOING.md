# What All Aboard Does Not Do

This is the most valuable file in the repository.

## The bar that makes this list derivable

Standing anywhere, at any time, you open the app and the next real Caltrains in both
directions from your nearest station are on screen — no tap, login, or setup — and the
times match the schedule Caltrain is running that day, holidays included. Everything not
required by that does not exist.

The app has two purposes, in this order (Charlie, 2026-12-23): to be a test app for Exact,
and to be useful. So it uses Exact the way its docs say to, and a gap in Exact is reported,
not quietly worked around. Being a test app does not justify a feature a rider has no use for.

The bar comes from Charlie's request on 2026-12-23. The exclusions below are Claude's
first draft of what it implies; strike any that are wrong.

## Not building

- **Other agencies.** No BART, Muni, VTA, or connections. It is a Caltrain app.
- **Trip planning.** No origin-to-destination search, itineraries, or transfers.
- **Accounts, sync, or analytics.** Nothing about the question needs to know who asked.
- **Sending your location anywhere.** Nearest-station is arithmetic on the device.
- **Fares, tickets, or Clipper.** Caltrain and Clipper already do this.
- **Notifications, alarms, or widgets.** You check it; it does not check on you.
- **A track map.** The answer is a time, not a picture.
- **Invented data.** No demo feed or simulated delays in the product. Scheduled times are
  labeled as scheduled until a live source says otherwise.
- **The 3 × 5 matrix.** `expo-jam-allaboard` compares stacks. This repository ships one.

## Process not doing

- No private patches to Exact. Fixes go upstream; this repository builds against its `main`.
- No doc-before-code requirement, per-PR metadata, or review rounds.
- No parity with, or acceptance suite from, `expo-jam-allaboard`.
- No accepting Draft LLPs on the author's behalf.

## Deliberately worse

- No backwards compatibility or stable internal APIs before 1.0.
- Sparse docs: the root LLP and the code.

## Moving something off this list

Write one line naming what it unblocks, and take something off the doing-list in the same
PR. If nothing can come off, the answer is no.

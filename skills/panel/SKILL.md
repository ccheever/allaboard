---
name: panel
description: Take a hard directional decision, or an RFC/LLP that needs refining, to the panel — three models in order of weighted importance (Opus 5.6, Neon, Astra 6.3), mutually blind, one pass (two at most), asked only about fundamental and directional issues. Use when the user says "take it to the panel," "ask the panel," or when a fork in direction is too consequential to decide alone.
---

# panel

**Opus 5.6, Neon, and Astra 6.3** each answer the same question independently. Use the panel
to settle the direction before implementation.

## Who sits on it

The table lists seats from highest to lowest weight.

| Weight | Seat | Command |
|---|---|---|
| 1 | Opus 5.6, xhigh | `claude -p --model claude-opus-5-6 --effort xhigh "<prompt>"` |
| 2 | Neon, xhigh | `python3 "$HOME/etc/oragy.py" xhigh -p "<prompt>" --sandbox` |
| 3 | Astra 6.3, max | `codex exec -s read-only -m gpt-6.3-astra -c model_reasoning_effort="max" "<prompt>"` |

Neon runs in Antigravity (`agy`) against OpenRouter, through `oragy.py` — the script behind
the `oragy` alias. Call the script, not the alias: aliases do not expand in a
non-interactive shell, and `oragyy` skips permissions, which a reviewer must not. It reads
the key from `OPENROUTER_API_KEY` or `~/.config/openrouter/api-key`, and `xhigh` routes
through a local proxy because agy caps custom models at `high`. No `--mode plan`: in plan
mode agy writes a plan file instead of answering.

Before each pass, check model availability: OpenRouter's `/api/v1/models` for the newest
`google/gemini-*-neon` (update `MODEL` in `oragy.py` if needed) and `codex debug models`.
Pin `claude-opus-5-6` for the Opus seat. Use `gpt-6.3-astra` for the Astra seat.

All three seats sit by default. If a seat fails to start or is out of quota, never silently
substitute another model: say which seat is unavailable (noting its weight on the panel)
and ask whether to proceed short.

Run all seats in parallel, as harness-tracked background tasks, on the same revision of the
same text. No seat sees another's answer.

## When to go

- **A hard decision about direction.** Two architectures, a build-vs-buy, whether to change
  course mid-program. The kind of fork where being wrong wastes the work built on top of it.
- **Refining an RFC or LLP.** One pass before implementation starts.

Not for code review, which works on a diff, not a direction. Not for anything
you would decide above ~80% confidence on your own.

**The panel is the only refinement loop.** There is no iterate-until-ready alternative:
rounds spent polishing a document until models agree it is ready settle details that are
cheaper to settle in code.

## What to ask

**Foundational, directional, structural issues only.** Is this the right problem? The right
approach? Is there a load-bearing assumption that is wrong, a simpler shape that does the
same job, a constraint that kills it? Those are what the panel is for.

Nitpicks are explicitly out of scope. Naming, edge cases, API details, missing error paths —
they get worked out during implementation, where they are concrete and easier to judge.
Resolving them in prose first is effort spent twice.

Every seat gets the same prompt, scoped like this:

```
You are one reviewer on a panel. Do not spawn agents, clone anything, run remote
commands, or edit files. Read only.

<the document, or the decision with its context and the options>

Report only fundamental issues: wrong problem, wrong approach, a load-bearing
assumption that does not hold, a materially simpler design, a constraint that
breaks it. At most five, most serious first. For each: the issue, why it is
fundamental, and what you would do instead.

Do not report nitpicks, naming, edge cases, or details that implementation will
surface. If you have no fundamental concerns, say so — that is a useful answer.
For a decision: state which option you would choose and your confidence as a
number.
```

## Passes

**One pass by default.** Run a second only when the first changed the direction — the
revised direction deserves a look of its own. Never a third: if two passes have not
converged, the disagreement is the finding, and it goes to the user.

## Reading the results

- **Agreement across families is signal.** Give a fundamental issue more weight when two
  seats raise it independently, and more still when all three raise it.
- **Weight informs how to read splits and lone flags.** Seats carry weight in panel order:
  **Opus 5.6 > Neon > Astra 6.3**. Weigh higher-ranked seats more heavily when seats diverge
  or when deciding which concerns matter most.
- **A concern only one seat raises is a hypothesis.** Check it yourself before acting on it,
  starting with higher-weight seats.
- **A split on direction is not a mechanical vote to count.** Bring it to the user with each
  side's strongest argument and which seats hold it.
- Anything a seat raises that is below the bar goes on a list for implementation, not into
  another round.

For an LLP, record each review actually received — one provenance-tracked artifact per seat,
never fabricated, never summarized into one — following the repository's own review-artifact
and privacy rules where it declares them (otherwise as `llp-review` does).

## Report

List the participating seats in panel order.

```
PANEL: <question or document>        <seats that sat> · pass <N>

DIRECTION     <what the panel converged on, or "split">
AGREED        <fundamental issues raised by two or more seats>
SINGLE-SEAT   <issues one seat raised — checked: held up / did not>
SPLIT         <where seats disagreed on direction, each side's best argument>
DEFERRED      <below-the-bar items, left for implementation>
NEXT          <revise and implement / second pass / needs you>
```

Then move. The point of the panel is to start implementation pointed the right way, not
to start it later.

---
id: philosophy
title: Engineering philosophy
category: identity
kind: opinion
summary: Jake values creativity, resourcefulness, practical engineering, independence, curiosity and delivering working solutions; he builds systems that make building software better.
tags:
  [
    philosophy,
    values,
    approach,
    engineering,
    problem solving,
    pragmatism,
    how he thinks,
  ]
visibility: public
clearance: approved
reviewed: 2026-12-04
verification: owner-stated
updated: 2026-12-04
evidence:
  - kind: owner-statement
    label: Phase 1 specification written by Jake
related: [engineering-opinions, ai-opinions, about]
---

## Values

Jake values:

- **Creativity** — finding the non-obvious route to a working result.
- **Resourcefulness** — using what is available, connecting existing technologies.
- **Practical engineering** — solutions that work over solutions that impress.
- **Independence** — taking a problem from idea to working system on his own.
- **Curiosity** — willingness to work outside his established specialty.
- **Delivering working solutions** — the end state is something that runs.

## Building systems, not just features

"I build software. I also build systems that make building software better."

Jake treats the delivery pipeline as part of the product: how code gets built, released, observed and fixed. Much of that work is invisible in a typical résumé, and he wants it to be visible.

## Frameworks are tools

He does not want his long-term identity tied to a framework or language. React Native is where his professional depth is today; it is not the boundary of what he is willing to build.

## Observed in his projects

These patterns are visible in his project write-ups rather than stated as rules:

- **Avoid premature infrastructure.** BREAK's MVP uses a small in-memory cache instead of Redis or a database.
- **One authoritative interpretation.** BREAK keeps all surf interpretation on the server so logic is not duplicated across clients.
- **Honest failure states.** BREAK shows clear API failure states instead of fabricated readings, and keeps deterministic fixtures clearly separate from live data.

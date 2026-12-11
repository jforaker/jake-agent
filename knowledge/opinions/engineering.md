---
id: engineering-opinions
title: Opinions on engineering
category: opinion
kind: opinion
summary: Jake's stated views — practical engineering over impressiveness, working solutions, career identity not tied to a framework, and visibility for delivery work.
tags:
  [
    opinions,
    engineering,
    views,
    beliefs,
    frameworks,
    react native,
    infrastructure,
    pragmatism,
    approach,
  ]
visibility: public
clearance: approved
reviewed: 2026-12-04
verification: owner-stated
updated: 2026-12-04
evidence:
  - kind: owner-statement
    label: Phase 1 specification written by Jake
related: [philosophy, ai-opinions]
---

## Stated views

- **Working solutions win.** He values practical engineering and delivering things that run.
- **Frameworks are not identities.** He does not want his long-term career identity tied to a specific framework or programming language.
- **Delivery work deserves visibility.** CI/CD, release engineering and observability are a frequently overlooked part of engineering value.

## Views implied by his work

From BREAK's design (his own descriptions, not separately stated as opinions):

- Don't introduce infrastructure (Redis, databases) before the product needs it.
- Keep domain logic in one authoritative place, behind a typed contract.
- Never present simulated data as real; prefer an explicit failure state to a fabricated reading.

## Not recorded

His views on specific languages, testing philosophies, team process, code review or architecture debates are not recorded. Do not invent them.

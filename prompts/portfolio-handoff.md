# Portfolio handoff: document this project

You are documenting this repository so its owner, Jake Foraker, can add it to his personal knowledge base: an AI agent that answers questions about his work. Produce two things:

1. A `docs/` directory that documents the project for people.
2. A handoff folder, `docs/portfolio/`, holding one knowledge entry in the exact format below, plus its images.

## Ground rules

- State only what the code, README, commit history or Jake confirms. Never invent users, downloads, revenue, performance numbers, dates, team sizes, or App Store or other public availability. If something is unknown, write "not recorded".
- Before writing, ask Jake the questions under "Questions for Jake" that the repository can't answer. If he isn't available, record the answers as unknowns.
- Keep secrets, API keys, account IDs, internal URLs, customer data and other people's personal data out of the text and the screenshots.
- If the work is owned by an employer, say so and set `visibility: private`.
- Don't change application code. Only add files under `docs/`.

## 1. `docs/`

- `docs/README.md`: what it is, the problem, who it's for, current status, how it works, how to run it.
- `docs/architecture.md`: components and data flow, with a Mermaid diagram.
- `docs/decisions.md`: key technical decisions (context, decision, why, alternatives, consequences). Include only decisions evidenced in the code or history, or confirmed by Jake.
- `docs/screenshots/`: PNG screenshots of the real running app, in light and dark mode if it supports both. Use demo or fixture data, never real personal data. Strip image metadata (for example with `exiftool -all=` or by re-exporting). Keep them at most about 1600px wide.

Keep each file short and factual.

## 2. `docs/portfolio/`

- `docs/portfolio/<id>.md`: the entry.
- `docs/portfolio/assets/<id>/`: copies of the 1 to 4 best screenshots, as png, jpg, webp or svg, with lowercase-kebab-case file names.

`<id>` is the project name in lowercase kebab case.

The entry is YAML frontmatter plus a Markdown body. The importer rejects unknown fields, so use only these:

```yaml
---
id: example-app
title: Example — one-line description
category: project
kind: fact
summary: One to three sentences, at most 500 characters. Include the status and anything not claimed, such as "not on the App Store".
tags: [lowercase, terms, people, would, search, for]
visibility: public # private if employer-owned or Jake says so
clearance: pending # always pending; Jake approves
verification: evidenced # backed by the repository
updated: YYYY-MM-DD # today
evidence:
  - kind: repository # asset | repository | link | owner-statement | document
    label: Example source repository and README
    ref: https://github.com/... # only if the repository is public; otherwise omit ref
related: [] # leave empty; links are added on import
project:
  name: Example
  tagline: A short line.
  status: prototype # concept | prototype | mvp | internal-tool | shipped
  statusDetail: What exists and how it's run or distributed. Be exact.
  ownership: independent # independent | employer
  featured: false
  domains: [Area, Area]
  stack: [Technology, Technology]
  highlights: # concrete and evidenced
    - ...
  demonstrates: # what it shows about Jake as an engineer
    - ...
  limitations:
    - ...
  media:
    - asset: example-app/main-screen.png # <id>/<file>, relative to the assets folder
      alt: What the image shows.
      caption: Optional context. Say if the values shown are sample data.
  diagrams: # optional; at most 24 nodes and 48 edges
    - id: system
      title: How it works
      groups:
        - { id: app, label: App }
      nodes:
        # kind: source | process | store | interface | client | hardware | model | human
        - { id: ui, label: UI, group: app, kind: client, detail: What it does. }
      edges:
        - { from: ui, to: api, label: optional }
  decisions: # optional
    - id: kebab-case-id
      title: ...
      context: ...
      decision: ...
      rationale: [...]
      alternatives:
        - { option: ..., tradeoff: ... }
      consequences: [...]
  processes: # optional; at most 16 steps
    - id: kebab-case-id
      title: ...
      steps:
        # actor: automation | model | human | data
        - { label: ..., detail: ..., actor: automation }
---
```

Body: these `##` sections, each one short paragraph of plain prose with no marketing language: Problem, Approach, Outcomes, Limitations, What it demonstrates.

In YAML, quote any value that contains `: ` or starts with a backtick.

## Questions for Jake

Ask only the ones the repository can't answer:

- Is this personal or employer-owned? Is it fine to show publicly?
- What's its status: does anyone use it, and is it released anywhere?
- Why did you build it? What was hard or interesting about it?
- Is there anything you don't want mentioned?

## Finish

Check that:

- the YAML parses
- every `media` asset exists under `docs/portfolio/assets/`
- every diagram edge points to an existing node id
- every node's group exists

Then end your final message with exactly this, filling in the real absolute path, so Jake can copy the message and send it in a jake-agent session:

Portfolio handoff ready. Send this in jake-agent:

```text
Ingest <absolute path to docs/portfolio>
```

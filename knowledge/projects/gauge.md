---
id: gauge
title: Gauge — a macOS menu bar reading of Codex and Claude usage
category: project
kind: fact
summary: Gauge is an independent native macOS menu bar app, written in Swift and SwiftUI, that shows how much of your Codex and Claude subscription usage remains. It reuses the official CLIs' existing sign-ins and never handles credentials. It runs locally with ad-hoc signing.
tags:
  [
    gauge,
    macos,
    menu bar,
    swift,
    swiftui,
    ai usage,
    codex,
    claude,
    quota,
    rate limits,
    small tools,
    design system,
    small currents,
    independent,
  ]
visibility: public
clearance: approved
reviewed: 2026-12-05
verification: evidenced
updated: 2026-12-05
evidence:
  - kind: repository
    label: Gauge source repository and README
    ref: https://github.com/jforaker/gauge
related: [trace, sniplink, small-currents]
project:
  name: Gauge
  tagline: A quiet read on what remains.
  status: prototype
  statusDetail: Working native app, built and run locally with ad-hoc signing. Developer ID signing, notarization and release packaging are future work.
  ownership: independent
  featured: false
  order: 11
  domains: [macOS utilities, Applied AI, Product design]
  stack:
    [Swift, SwiftUI, macOS 14+, Swift Package Manager, Codex CLI, Claude CLI]
  highlights:
    - Shows session and weekly usage remaining for Codex and Claude in a menu bar popover.
    - Reads usage through each CLI's own interface, running as the signed-in user. It never collects, copies or stores credentials, and sends no prompts.
    - Refreshes on launch, every five minutes, after wake and on demand. A failed refresh keeps the last reading with its original timestamp instead of inventing a new one.
    - Paper and Night appearances follow the system, with a menu bar dot showing the lowest reading across providers.
    - Built on Jake's shared SmallCurrentsDesign Swift package for colours, type and quota thresholds.
    - 'A `--diagnose` mode performs real reads and prints only percentages, with no account details.'
  demonstrates:
    - Small, focused native tools that remove everyday friction
    - Careful handling of credentials and stale data
    - A shared design system reused across native apps
  limitations:
    - Distributed locally with ad-hoc signing only; not notarized or released.
    - Depends on experimental CLI interfaces that may change.
    - API-key accounts may not report subscription limits.
---

Gauge is a native macOS menu bar app that shows how much of your Codex and Claude subscription usage remains. Its README labels it "SS–04 · AI usage · by Small Currents".

## Problem

Subscription limits for AI coding tools reset on session and weekly windows, and it's easy to run out mid-task without noticing.

## Approach

A Swift/SwiftUI status item opens a popover of session and weekly readings. Rather than asking for credentials, Gauge runs the Codex and Claude CLIs as the signed-in macOS user and asks each for its usage through its own interface. It sends no prompt, and Claude hooks and tools are disabled for the read. Readings are held in memory. When a refresh fails, the previous reading stays visible with a failure notice and its original time.

Visual design comes from the SmallCurrentsDesign Swift package, pinned to a tagged release: Barlow, IBM Plex Mono and Cutive Mono type; Paper and Night appearances; and shared good/fair/poor cutoffs for quota remaining.

## Outcomes

A working app that can be run with `swift run Gauge` or built into a standalone `.app`, with tests and a fixture mode that renders the real popover in both appearances.

## Limitations

It is built and signed locally only; notarization, launch at login, account selection and release packaging are future work. The CLI interfaces it reads are experimental.

## What it demonstrates

Jake's habit of building small, well-finished tools for his own workflow, and of treating credentials and stale data carefully.

---
id: trace
title: Trace — a macOS menu bar app for understanding your internet connection
category: project
kind: fact
summary: Trace is an independent native SwiftUI menu bar app that watches a Mac's connection health, keeps a local history of issues, and runs optional speed tests with Apple's networkQuality tool. It started as an Expo/React Native phone app, which is now paused. It runs locally with ad-hoc signing.
tags:
  [
    trace,
    macos,
    menu bar,
    swift,
    swiftui,
    network,
    internet,
    speed test,
    ping,
    diagnostics,
    networkquality,
    react native,
    expo,
    design system,
    independent,
  ]
visibility: public
clearance: approved
reviewed: 2026-12-05
verification: evidenced
updated: 2026-12-05
evidence:
  - kind: repository
    label: Trace source repository and README (private)
related: [gauge, sniplink, small-currents]
project:
  name: Trace
  tagline: Understand your Mac's internet connection.
  status: prototype
  statusDetail: Working native Mac app, built and run locally with ad-hoc signing. Distribution would need Developer ID signing and notarization. The earlier React Native phone app is paused.
  ownership: independent
  featured: false
  order: 12
  domains: [macOS utilities, Networking, Product design, Mobile]
  stack:
    [
      Swift,
      SwiftUI,
      macOS 14+,
      NWPathMonitor,
      networkQuality,
      Expo / React Native (paused mobile app),
    ]
  highlights:
    - Routine checks combine network path changes, ICMP pings to the router, Cloudflare and Google, a DNS lookup and small HTTPS requests. Each is recorded separately, so failed pings alone aren't read as an outage.
    - Speed tests use Apple's networkQuality tool, with download and upload measured separately by default. Raw output is kept for verification, and a network change mid-test discards the result.
    - A history "almanac" shows a year calendar, notable episodes and per-day timelines from a bounded local JSON archive. Reports can be copied as text or exported as JSON.
    - The native app has no third-party dependencies, and its core logic lives in a Swift package with its own tests.
    - Uses Small Currents design tokens, with Paper and Night appearances.
  demonstrates:
    - Moving a product from React Native to native SwiftUI when the platform calls for it
    - Being honest about measurements — evidence, not verdicts
    - Small, focused native tools
  limitations:
    - Not notarized or distributed; deliberately not sandboxed so it can run macOS diagnostic tools, which rules out the Mac App Store.
    - Speed results describe the path to Apple's test service at that moment, not your plan's speed.
    - The React Native phone app is paused, and its readings aren't imported into the native history.
---

Trace is a native SwiftUI menu bar app for understanding a Mac's internet connection. It watches connection health, keeps a local timeline, and runs an optional capacity test with Apple's `networkQuality` tool.

## Problem

When the internet feels slow, it's hard to tell whether the Wi-Fi, the router, DNS or the provider is at fault, or whether anything is wrong at all.

## Approach

Trace runs routine checks every few minutes: network path monitoring, pings to the router and two public resolvers, a DNS lookup and small HTTPS requests. It stores each result separately so the evidence stays legible. A ping failure alone isn't treated as the internet being down. Speed tests are explicit, use Apple's own tool, keep the raw output and the equivalent Terminal command, and are thrown out if the network changes mid-test.

History is kept in a bounded, atomically written JSON file, with a year calendar that highlights notable episodes rather than every brief blip.

Trace began as an Expo/React Native phone app with a Cloudflare-based speed test. That app is paused, and the Mac app is a separate native build that uses the Small Currents design tokens.

## Outcomes

A working native menu bar app with history, reports and a tested core package. The README doesn't describe a public release.

## Limitations

It isn't notarized or distributed, and it isn't sandboxed so it can run diagnostic tools, which rules out the Mac App Store. Its health thresholds are its own product choices, and its results are evidence, not proof of an ISP or router fault.

## What it demonstrates

Jake's taste for small native utilities, and his care about not overstating what a measurement means.

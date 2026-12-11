---
id: small-currents-design
title: Small Currents Design — shared design system for four apps
category: project
kind: fact
summary: Small Currents Design provides shared design tokens, component specs, and icons for Break, Trace, Scratch, and Gauge. The design package is released on GitHub at v1.8.2 and its browser guide is labeled a working draft. Jake uses it for his personal projects. Individual app distribution is not recorded.
tags: [small currents, design system, design-system, design tokens, design-tokens, style guide, react-native, react native, swift, swiftpm, css, theming, component-specs, paper, night, break, trace, gauge, scratch, independent]
visibility: public
clearance: approved
reviewed: 2026-12-10
verification: evidenced
updated: 2026-12-10
evidence:
  - kind: repository
    label: Small Currents Design source repository and README
    ref: https://github.com/jforaker/small-currents-design
  - kind: owner-statement
    label: Jake Foraker on ownership, portfolio visibility, current use, and motivation
related: [small-currents, break, trace, gauge]
project:
  name: Small Currents Design
  tagline: Shared design tokens and component rules for four Small Currents apps.
  status: internal-tool
  statusDetail: The design package is tagged v1.8.2 on GitHub, and the README links to a hosted working-draft guide. The guide also runs locally on a static server. The Node package is marked private in package.json. Jake is the sole user and uses it for his personal projects.
  ownership: independent
  featured: false
  domains: [Design systems, Cross-platform UI]
  stack: [Python, JSON, TypeScript, React Native, Swift, SwiftPM, CSS, HTML]
  highlights:
    - Generates React Native and Swift tokens and CSS color stylesheets from a single JSON source.
    - Defines Paper and Night color sets and maps four instruments to their accent, selection ground, and chart fill.
    - Includes seven component specs and browser previews plus platform icon assets.
  demonstrates:
    - Defines reusable UI rules across four products while retaining distinct visual identities.
    - Packages shared design data for native and web consumers with platform-specific theme resolution.
  limitations:
    - Distribution of the individual apps is not recorded.
    - App projects bundle their own fonts. CSS generation covers color tokens.
  media:
    - asset: small-currents-design/intro-paper.png
      alt: Small Currents design guide cover in the Paper theme, "Software worth keeping.", with the calm, precise, analog principles.
    - asset: small-currents-design/intro-night.png
      alt: The same design guide cover and principles in the Night theme.
    - asset: small-currents-design/marks-night.png
      alt: Typed wordmarks and app icons for Break, Trace, Scratch and Gauge, each with its accent colour.
    - asset: small-currents-design/color-neutrals-night.png
      alt: Shared neutral colours (Night, Graphite, Ink, Chalk, Stone, Ash, Sand, Paper, Card) and the studio accent, Survey Blue.
    - asset: small-currents-design/color-accents-night.png
      alt: One accent per app with Paper and Night values, plus the shared good, fair and poor verdict colours.
    - asset: small-currents-design/type-paper.png
      alt: Type system in the Paper theme — Barlow, IBM Plex Mono and Cutive Mono — with the size scale.
      caption: Readings in the type samples are sample values.
    - asset: small-currents-design/type-night.png
      alt: The same type system in the Night theme.
      caption: Readings in the type samples are sample values.
    - asset: small-currents-design/components-night.png
      alt: Component guide with an annotated Trace reading, navigation, chart, status marks, findings, actions and Break's place pills.
      caption: Speeds, latencies and surf readings are sample data from the guide.
    - asset: small-currents-design/rules-voice-paper.png
      alt: Layout rules (hairlines, spacing, radius, elevation, motion, charts) and voice guidelines with write-this, not-that examples.
  diagrams:
    - id: token-pipeline
      title: How the shared tokens reach each platform
      groups:
        - { id: source, label: Source and build }
        - { id: outputs, label: Platform outputs }
      nodes:
        - { id: tokens, label: Token JSON, group: source, kind: source, detail: Defines colors and shared type and layout values. }
        - { id: generator, label: Python generator, group: source, kind: process, detail: Generates platform-specific files. }
        - { id: react-native, label: React Native, group: outputs, kind: interface, detail: Exposes typed tokens and a theme hook. }
        - { id: swift, label: Swift package, group: outputs, kind: interface, detail: Exposes generated Swift token types. }
        - { id: css, label: CSS, group: outputs, kind: interface, detail: Exposes semantic color properties. }
      edges:
        - { from: tokens, to: generator }
        - { from: generator, to: react-native }
        - { from: generator, to: swift }
        - { from: generator, to: css }
---
## Problem

Jake wanted a consistent way to design his personal apps and keep them in sync. He also wanted to learn how to maintain a design system across native mobile, macOS, and the web.

## Approach

A Python script generates React Native, Swift, and CSS exports from JSON tokens. The written rules, component examples, and browser guide show how to use those values in Paper and Night.

## Outcomes

Jake uses the system for his personal projects. The repository contains a versioned design package, seven component specs with HTML previews, and a browser style guide. Release v1.8.2 includes the CSS entry point for system appearance.

## Limitations

The guide describes itself as a working draft. Individual app distribution and measured outcomes are not recorded. App projects bundle their own fonts.

## What it demonstrates

Jake defined semantic tokens and interaction rules that can be shared across products, then exposed the tokens in forms that React Native, Swift, and web consumers can use.

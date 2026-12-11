---
id: break
title: BREAK — surf conditions instrument
category: project
kind: fact
summary: BREAK is an independent surf conditions instrument. A server-side SurfEngine turns marine, weather and tide data into surf size, quality, the best remaining window and the reasons why; a calm Expo app presents it. Working MVP with live data; field calibration outstanding.
tags:
  [
    break,
    surf,
    forecast,
    expo,
    react native,
    fastify,
    typescript,
    full-stack,
    backend,
    domain modeling,
    data normalization,
    scoring,
    product design,
    svg,
    visualization,
    open-meteo,
    noaa,
    caching,
    cloud agents,
    independent,
  ]
visibility: public
clearance: approved
reviewed: 2026-12-04
verification: owner-stated
updated: 2026-12-04
evidence:
  - kind: owner-statement
    label: BREAK project description written by Jake
  - kind: asset
    label: Development build screenshots (Now and Forecast screens)
    ref: break/now-screen.png
related: [beam, philosophy, capabilities]
project:
  name: BREAK
  tagline: A calm, precise surf instrument. The phone presents; the server interprets.
  status: mvp
  statusDetail: Working MVP with live upstream data integration and end-to-end validation. Field calibration remains outstanding.
  ownership: independent
  maintainer: jforaker / Scratch Studios, with cloud coding agents
  featured: true
  order: 1
  domains:
    [
      Independent product,
      Mobile engineering,
      Backend architecture,
      Domain modeling,
      Creative technology,
    ]
  stack:
    [
      Expo,
      React Native,
      TypeScript,
      Fastify,
      Yarn 4 workspaces,
      Open-Meteo Marine API,
      Open-Meteo Weather API,
      NOAA CO-OPS tides,
      SurfEngine (custom),
      Shared TypeScript contracts,
      Custom SVG,
      React Native Maps,
    ]
  highlights:
    - Provider adapters normalise three heterogeneous upstream APIs into one ocean model.
    - A server-side SurfEngine scores conditions against per-spot profiles and explains its reasoning.
    - Daily forecasts find coherent surfable windows instead of averaging a whole day.
    - The client consumes a typed forecast contract and calculates nothing itself.
    - Deliberately small infrastructure — in-memory caching and in-flight request deduplication.
  demonstrates:
    - Independent product conception
    - Full-stack engineering
    - Mobile application architecture
    - Backend API design
    - Domain modeling and environmental data normalisation
    - Algorithm and scoring system design
    - Separating business logic from presentation
    - Pragmatic infrastructure decisions
    - Testing and development tooling
    - Data visualisation and product design sensibility
    - Working effectively with cloud coding agents
  limitations:
    - Field calibration against observed Steamer Lane conditions is outstanding.
    - SurfEngine coefficients are engineering hypotheses, not scientifically validated.
    - Not publicly distributed — not on the App Store.
    - Covers nine Santa Cruz-area spots only.
  media:
    - asset: break/now-screen.png
      alt: BREAK Now screen showing surf height, quality rating, conditions and the best window for Steamer Lane
      caption: Now screen, development build. Readings are historical from the moment of capture — not live conditions.
    - asset: break/forecast-screen.png
      alt: BREAK Forecast screen showing an hourly surf height chart with the best window highlighted
      caption: Forecast screen, development build. Historical values — not live conditions.
  diagrams:
    - id: system
      title: BREAK system architecture
      description: Three upstream providers are normalised behind adapters, interpreted by the SurfEngine using server-owned spot profiles, and served through a typed forecast contract to the Expo app.
      groups:
        - { id: upstream, label: Upstream providers }
        - { id: server, label: BREAK server (Fastify) }
        - { id: contract, label: Shared contract }
        - { id: client, label: Expo app }
      nodes:
        - id: marine
          label: Open-Meteo Marine
          group: upstream
          kind: source
          detail: Swell and wave data. Cached for roughly 30 minutes.
        - id: weather
          label: Open-Meteo Weather
          group: upstream
          kind: source
          detail: Wind and weather data. Cached for roughly 15 minutes.
        - id: tides
          label: NOAA CO-OPS
          group: upstream
          kind: source
          detail: Tide predictions. Cached for roughly 6 hours. All current spots share station 9413745, so concurrent requests reuse tide data.
        - id: adapters
          label: Provider adapters
          group: server
          kind: process
          detail: Isolate external payload shapes. Nothing downstream depends on a provider's response format.
        - id: ocean-model
          label: Normalised ocean model
          group: server
          kind: store
          detail: One consistent representation of swell, wind, tide, period and direction, regardless of source.
        - id: spot-profiles
          label: Spot profiles
          group: server
          kind: store
          detail: Server-owned coordinates and calibration hypotheses per spot — swell exposure, size multipliers, period sensitivity, wind tolerance, tide preferences.
        - id: surfengine
          label: SurfEngine
          group: server
          kind: process
          detail: Interprets normalised conditions against a spot profile. Produces estimated surf height, quality, human-readable reasons and recommended windows.
        - id: api
          label: BREAK API
          group: server
          kind: interface
          detail: Serves computed forecasts (cached ~10 minutes) with in-flight request deduplication and explicit failure states instead of fabricated readings.
        - id: shared
          label: packages/shared
          group: contract
          kind: interface
          detail: TypeScript contract types only. Deliberately contains no business logic.
        - id: app
          label: Expo app
          group: client
          kind: client
          detail: Presents the forecast contract — current conditions, best window, five-day forecast, spot directory and map. Calculates no surf height, quality, scoring, reasons or windows.
      edges:
        - { from: marine, to: adapters }
        - { from: weather, to: adapters }
        - { from: tides, to: adapters }
        - { from: adapters, to: ocean-model, label: normalise }
        - { from: ocean-model, to: surfengine }
        - { from: spot-profiles, to: surfengine, label: calibrate }
        - { from: surfengine, to: api, label: forecast }
        - { from: api, to: shared, label: typed contract }
        - { from: shared, to: app, label: consume }
  processes:
    - id: surfengine-method
      title: How the SurfEngine assesses conditions
      description: The forecasting methodology, from raw provider data to an explained recommendation.
      steps:
        - label: Fetch upstream data
          actor: data
          detail: Marine and weather data from Open-Meteo, tide predictions from NOAA CO-OPS, each with its own cache lifetime.
        - label: Normalise
          actor: automation
          detail: Provider adapters convert each payload into a single normalised ocean model so the engine never sees provider-specific shapes.
        - label: Apply the spot profile
          actor: automation
          detail: Each spot has calibration hypotheses for swell directional exposure, local size multipliers, wave period sensitivity, wind orientation and speed tolerance, and tide range and trend preferences.
        - label: Estimate size and quality
          actor: automation
          detail: The engine estimates surf height and a quality assessment for each hour from the profile-adjusted conditions.
        - label: Explain
          actor: automation
          detail: Generates human-readable reasons (for example large swell, light offshore wind, rising tide) so the assessment is never a bare number.
        - label: Find windows
          actor: automation
          detail: Identifies coherent useful windows rather than averaging the whole day. For today, elapsed hours are excluded, and a favourable window that is already underway is recognised as such.
      notes:
        - Coefficients are engineering hypotheses awaiting field calibration against observed Steamer Lane conditions.
        - The engine is not presented as scientifically validated or as a replacement for established surf forecasting services.
  decisions:
    - id: server-owned-interpretation
      title: Keep all surf interpretation on the server
      context: Surf quality depends on many interacting variables and spot-specific behaviour. That logic will change constantly as calibration improves.
      decision: The server owns every surf interpretation. The app consumes a defined forecast contract and does not calculate surf height, quality, scoring, reasons or best windows. The shared package holds contract types, not business logic.
      rationale:
        - One authoritative interpretation of conditions.
        - The domain model can evolve without shipping app updates.
        - Forecasting logic cannot drift or duplicate across clients.
      alternatives:
        - option: Compute forecasts on device
          tradeoff: Works offline-ish and saves server work, but every calibration change needs an app release and logic is duplicated per client.
        - option: Share engine code through packages/shared
          tradeoff: Convenient, but blurs the contract boundary and invites clients to re-interpret data.
      consequences:
        - The phone stays a calm, precise instrument.
        - The server becomes the place where calibration work happens.
    - id: in-memory-cache
      title: Use a small in-memory cache instead of Redis
      context: Upstream data changes on different timescales and many requests ask for the same data — every current spot shares one NOAA tide station.
      decision: The MVP uses a lightweight in-memory cache with per-source lifetimes (marine ~30 min, weather ~15 min, tides ~6 h, computed forecasts ~10 min) plus in-flight request deduplication.
      rationale:
        - Matches each data source's real update rate.
        - Shared tide station means concurrent requests reuse one tide fetch.
        - Avoids operating Redis or a database before there is a need.
      alternatives:
        - option: Redis
          tradeoff: Shared across instances and survives restarts, but adds infrastructure to run and pay for before the MVP needs it.
        - option: No cache
          tradeoff: Simplest, but hammers upstream APIs and slows every request.
      consequences:
        - Cache is per-process and resets on restart — acceptable for an MVP.
        - Revisit if the server scales horizontally.
---

BREAK is a surf conditions instrument. It helps someone immediately understand how big the surf is, how good it is, when the best remaining window is, and _why_.

The product philosophy: **the phone should be a calm, precise instrument, while the server owns every surf interpretation.**

It is maintained by jforaker / Scratch Studios with cloud coding agents. Scratch Studios and Small Currents are separate names; do not treat them as interchangeable.

## Problem

Surf forecasting means interpreting several independent environmental variables at once: swell, wind, tide, wave period, direction and local spot characteristics. Raw meteorological data is overwhelming. BREAK turns it into answers to practical questions:

- How big is the surf?
- How good are the conditions?
- When is the best remaining window?
- Why are conditions favourable or unfavourable?
- How do nearby spots compare?

## Approach

External provider payloads are isolated behind adapters and normalised into a consistent ocean model. A server-side **SurfEngine** interprets that model using individual surf spot profiles and produces estimated surf height, quality, explanations and recommended windows.

The mobile app consumes a defined forecast contract and calculates nothing on its own. The shared package contains contract types only. This separation is deliberate: the domain model evolves independently of the presentation layer, there is a single authoritative interpretation, and forecasting logic cannot be duplicated across clients.

## Architecture

```text
Open-Meteo Marine ──┐
Open-Meteo Weather ─┼─> BREAK Server ─> SurfEngine ─> BREAK API ─> Expo App
NOAA Tides ─────────┘
```

The repository separates `app/`, `server/` and `packages/shared/`.

## SurfEngine

Each spot profile contains initial calibration hypotheses for swell directional exposure, local size multipliers, wave period sensitivity, wind orientation and speed tolerance, and tide range and trend preferences.

Daily forecasts identify coherent useful windows instead of averaging the whole day. For the current day, elapsed hours are excluded from recommendations, and an already-active favourable window is recognised.

The coefficients are engineering hypotheses that require calibration against observed conditions. The engine is not scientifically validated and is not a proven replacement for established surf forecasting services.

## Supported spots

Nine Santa Cruz-area spots: Steamer Lane, Cowell's, Pleasure Point, Four Mile, Davenport Landing, Waddell Creek, The Hook, 26th Avenue and Capitola. Coordinates, profiles and calibration parameters are server-owned.

## Implemented features

- Live marine, weather and tide data pipelines
- Current conditions instrument and server-generated best-window recommendations
- Human-readable explanations of conditions
- Multi-spot directory with session-scoped spot selection
- Five-day forecast with server-owned daily aggregation
- Regional map with spot previews
- iPhone and iPad support; Android development support
- Persisted light and dark display preferences
- Explicit deterministic fixture mode, kept clearly separate from live data
- End-to-end validation against live upstream data
- Lightweight upstream caching and in-flight request deduplication
- Clear API failure states instead of fabricated readings

## Infrastructure decisions

BREAK deliberately avoids unnecessary infrastructure. The MVP uses a small in-memory cache rather than Redis or a database. Approximate lifetimes: marine data 30 minutes, weather 15 minutes, tide predictions 6 hours, computed forecasts 10 minutes. All current spots share NOAA station 9413745, so concurrent requests reuse tide data.

The development workflow uses pinned service ports, explicit environment configuration, workspace scripts and local diagnostic utilities.

## Design

BREAK is designed as an instrument, not a conventional weather app: quiet dark surfaces, restrained desaturated green accents, instrument-inspired typography, generous whitespace, minimal custom SVG visualisations, large legible numerical readings, understated navigation and concise explanations of complex conditions.

The forecast screenshot also shows an "Ask Mike" AI forecast panel captioned as using the day's forecast data with Cloudflare and OpenAI. That feature is not otherwise documented here.

## Outcomes

A working MVP with live upstream data and end-to-end validation against real data. It is not publicly distributed and not on the App Store.

## Limitations

Field calibration against observed Steamer Lane conditions is outstanding. Any discussion of forecast accuracy or product maturity should say so.

## What it demonstrates

BREAK is not "a React Native surf app". The interesting engineering is the system that transforms heterogeneous environmental data into an understandable, location-aware assessment: domain modelling, data normalisation, scoring design, a clean server/client boundary, pragmatic infrastructure and product design.

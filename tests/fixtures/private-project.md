---
id: private-fixture
title: Quillfeather harbour relay (private test fixture)
category: project
kind: fact
summary: A fictional private project used only by tests. Its distinctive words (quillfeather, harbour relay) must never appear in non-owner tool output.
tags:
  [
    quillfeather,
    harbour relay,
    private fixture,
    confidential,
    internal tool,
    employer,
  ]
visibility: private
clearance: pending
verification: owner-stated
updated: 2026-12-04
evidence: []
related: [break]
project:
  name: Quillfeather harbour relay
  tagline: Fictional confidential system for visibility tests.
  status: internal-tool
  statusDetail: Fictional. Exists only in tests/fixtures.
  ownership: employer
  featured: true
  order: 99
  domains: [Quillfeather domain]
  stack: [Quillfeather engine, Harbour relay]
  highlights:
    - The quillfeather engine routes harbour relay messages.
  demonstrates:
    - Quillfeather orchestration
  limitations:
    - Fictional.
  processes:
    - id: pipeline
      title: Quillfeather pipeline
      steps:
        - label: Collect
          actor: automation
          detail: The harbour relay collects quillfeather signals.
        - label: Review
          actor: human
          detail: A person reviews every quillfeather proposal.
      notes: []
  diagrams:
    - id: system
      title: Quillfeather architecture
      groups:
        - { id: relay, label: Harbour relay }
      nodes:
        - {
            id: engine,
            label: Quillfeather engine,
            group: relay,
            kind: process,
            detail: Routes harbour relay messages.,
          }
        - {
            id: review,
            label: Quillfeather review,
            group: relay,
            kind: human,
            detail: Reviews proposals.,
          }
      edges:
        - { from: engine, to: review }
---

A fictional private project. The quillfeather harbour relay exists only to prove private entries stay private.

## Problem

Tests need private content that is safe to commit.

## Approach

The harbour relay routes quillfeather messages.

## Outcomes

None. It is fictional.

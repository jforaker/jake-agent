---
id: wander
title: Wander — an autonomous agent with a persistent computer and no assigned task
category: project
kind: fact
summary: Wander is an independent experiment in agent autonomy. A TypeScript CLI gives an AI agent its own persistent Linux sandbox, no assigned task, and a full record of what it does across runs. It is a v0 prototype for running locally.
tags:
  [
    wander,
    autonomous agent,
    agents,
    applied ai,
    sandbox,
    daytona,
    openai,
    responses api,
    observability,
    experiment,
    cli,
    typescript,
    sqlite,
    independent,
  ]
visibility: public
clearance: approved
reviewed: 2026-12-05
verification: evidenced
updated: 2026-12-05
evidence:
  - kind: repository
    label: Wander source repository and README (private)
related: [philosophy, ai-opinions]
project:
  name: Wander
  tagline: A persistent computer, an autonomous agent, and a record of what happens.
  status: prototype
  statusDetail: Working v0 CLI run by hand from a local checkout. No scheduler or web app; not distributed.
  ownership: independent
  featured: false
  order: 10
  domains: [Applied AI, Autonomous agents, Developer tooling, Observability]
  stack:
    [
      TypeScript,
      Node.js,
      OpenAI Responses API,
      Daytona sandboxes,
      SQLite (node:sqlite),
    ]
  highlights:
    - Each named "Wanderer" gets its own private, persistent Daytona sandbox. Later runs start with fresh model context but find whatever files earlier runs left behind.
    - No task, planner or memory pipeline. The tools are a shell and a bounded public-resource downloader, plus optional hosted web search.
    - Every run is recorded in local SQLite. That covers the streamed model output, every shell call and its full output, and before/after manifests of the workspace with content hashes.
    - Hard limits on run time, turns, tokens, command time and tool output. A token budget checks the exact input size before every model request.
    - '`wander site` exports run history as a static HTML journal that needs no server or JavaScript.'
    - 'The downloader rejects private and loopback addresses, pins DNS answers, and never overwrites files.'
  demonstrates:
    - Applied AI infrastructure built around observation and safety limits rather than prompts alone
    - Careful lifecycle engineering — cleanup, interruption, locking and recovery
    - Treating agent output as evidence to inspect, not something to trust
  limitations:
    - A v0 prototype run manually from a local checkout; there is no scheduler or web app.
    - The rule against consequential outside actions is a prompt instruction, not network enforcement.
    - Workspace snapshots are manifests, not full backups.
    - Results of individual runs and experiments are not recorded here.
  processes:
    - id: run-lifecycle
      title: One Wander run
      steps:
        - label: Record the run
          detail: A running row is written to local SQLite before anything starts.
          actor: data
        - label: Start the sandbox
          detail: The Wanderer's persistent Daytona sandbox resumes with its disk intact.
        - label: Baseline capture
          detail: A manifest of /workspace records every path, file hash and mode.
          actor: data
        - label: Agent loop
          detail: The model decides what to do and calls the shell; each call runs in the sandbox under a supervisor and timeout.
          actor: model
        - label: Final capture
          detail: A second manifest is taken, so the run's file changes can be diffed.
          actor: data
        - label: Stop
          detail: The sandbox is stopped even after failures or Ctrl-C. Disk persists for the next run.
        - label: Observe
          detail: A person reviews history, events and diffs, or exports the static site.
          actor: human
---

Wander is an independent experiment in agent autonomy: a persistent Linux computer, an AI agent with no assigned task, and a record of what happens. Wander supplies the tools and the observation. The agent decides what to do, and what, if anything, to leave behind for its future self.

## Problem

Most agent setups hand the model a task and judge the output. Wander asks a different question: what does an agent do with a persistent computer and no instructions, and how can you see exactly what it did?

## Approach

A TypeScript CLI creates one private Daytona sandbox per named Wanderer and runs the agent through the OpenAI Responses API with a shell tool. Each run starts the sandbox, captures the workspace, lets the model work within fixed limits, captures the workspace again, and stops the sandbox. Later runs keep the same disk but get no summaries, diffs or memory from earlier runs. Whatever continuity exists is what the agent chose to leave in the filesystem.

Everything is recorded locally in SQLite: the model's streamed text, every tool call with its full output, token usage, and file manifests. The prompt and config are saved with every run. Jake has also used it for a structured experiment that gives the agent a long-term objective with strict boundaries: no spending, no accounts, no contacting people and no publishing.

## Outcomes

A working v0 CLI with run history, diffs and a static HTML journal export, plus a test suite that runs against a scripted model and a local test sandbox.

## Limitations

It's a prototype run by hand from a local checkout. The boundaries on outside actions are prompt instructions, not network controls, so identity credentials are kept out of the sandbox entirely. Results of particular runs or experiments are not recorded in this knowledge base.

## What it demonstrates

Jake's applied AI work leans toward infrastructure around the model — limits, observation, recovery and evidence — rather than prompts alone.

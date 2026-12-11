# JF Agent

An AI representative of Jake Foraker. Visitors ask about his work, projects and thinking. The agent answers from a curated, reviewable knowledge base, using real server-side tools and rendering typed visual components (project cards, architecture diagrams, comparisons, decision records). It is explicitly an AI and never claims to be Jake.

Phase 1 runs locally. **Nothing is deployed, and no knowledge entry is approved for public release yet.**

```bash
yarn install
yarn dev            # http://localhost:5173
```

Without an API key, the app runs in **fixture mode**: a deterministic, clearly labelled stand-in model that still calls the real tools. To use a real model, add a key to `.dev.vars` (created on first `yarn dev`) and restart:

```
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-6.1-sol   # optional, this is the default
```

Requirements: Node 22+, Yarn 4 (via Corepack: `corepack enable`).

`yarn helper` prints every command and your current local configuration: whether a key is set (never its value), the model and the audience.

---

## Architecture

```
browser (React SPA)                     Cloudflare Worker (src/server/worker.ts)
┌──────────────────────┐   POST /api/chat   ┌───────────────────────────────────────────┐
│ useChat (AI SDK UI)  │ ─────────────────▶ │ http.ts   validate origin, size, roles    │
│ ActivityStack        │                    │ config.ts environment → audience + model  │
│ Generative registry  │ ◀── UI msg stream ─│ agent/run.ts streamText + tools + limits  │
│ Markdown + citations │                    │ tools/    knowledge + render tools        │
└──────────────────────┘                    │ knowledge/ KnowledgeView (audience-scoped)│
                                            └─────────────────┬─────────────────────────┘
                                                              │ virtual:knowledge
                                            build/knowledge-plugin.ts (Vite)
                                            dev: all entries · build: published only
                                                              │
                                            knowledge/**/*.md (YAML frontmatter + Markdown)
```

| Layer            | Where                                                 | Notes                                                                                                                                                                                                                          |
| ---------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Knowledge source | `knowledge/`                                          | Markdown with strict YAML frontmatter, validated by Zod (`src/server/knowledge/schema.ts`).                                                                                                                                    |
| Bundling         | `build/`                                              | A Vite plugin turns the corpus into a `virtual:knowledge` module **for the worker only**. The client build refuses to import it. Production builds contain only published entries, with references to hidden entries stripped. |
| Retrieval        | `src/server/knowledge/search.ts`                      | Field-weighted BM25 behind a `Retriever` interface (title > tags > summary > headings > body). Small corpus, no embeddings needed yet. Swappable later.                                                                        |
| Visibility       | `visibility.ts`, `view.ts`                            | Every tool reads through a `KnowledgeView` scoped to one audience. Hidden entries are indistinguishable from missing ones.                                                                                                     |
| Agent loop       | `src/server/agent/run.ts`                             | AI SDK `streamText`, max 6 steps, max 12 tool calls per turn, duplicate-call rejection, and a forced text-only final step. Reasoning is never streamed to the client.                                                          |
| Model provider   | `src/server/providers/openai.ts`                      | `@ai-sdk/openai` (Responses API) with `store: false`.                                                                                                                                                                          |
| Generative UI    | `src/shared/components.ts` → `src/client/generative/` | One Zod schema per component is shared by server and client. The server builds payloads from knowledge; the client validates again before rendering.                                                                           |
| UI               | `src/client/`                                         | React 19, plain CSS on Small Currents tokens (`small-currents-design/auto.css`, Paper and Night), Barlow + IBM Plex Mono + Cutive Mono.                                                                                                                                                                         |

## Environment configuration

| Variable                  | Default                                               | Meaning                                                                                                             |
| ------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `OPENAI_API_KEY`          | (none)                                                | Server-side only. Never exposed to the browser. Missing in development → fixture mode; missing in production → 503. |
| `OPENAI_MODEL`            | `gpt-6.1-sol`                                         | Any OpenAI Responses model with tool calling (e.g. `gpt-6-luna` for cheaper runs).                                  |
| `OPENAI_REASONING_EFFORT` | `low`                                                 | Applied only if the model supports that effort level.                                                               |
| `ENVIRONMENT`             | `production` (wrangler) / `development` (`.dev.vars`) | Anything other than `development` forces the public audience and disables fixture mode.                             |
| `AGENT_AUDIENCE`          | `public`                                              | `public`, `preview` or `owner`. Only honoured in development.                                                       |

**Audiences**

| Audience  | Sees                                               | Use                                                                 |
| --------- | -------------------------------------------------- | ------------------------------------------------------------------- |
| `public`  | `visibility: public` **and** `clearance: approved` | What production serves.                                             |
| `preview` | public entries not rejected (pending included)     | Test the public experience before approving. Default for local dev. |
| `owner`   | everything, including private entries              | Local only. Set `AGENT_AUDIENCE=owner` in `.dev.vars`.              |

Owner mode is a server-side environment setting, not a client flag. In any non-development environment it is ignored. A future deployed owner mode must sit behind real authentication (e.g. Cloudflare Access) and must not reuse this switch.

## Knowledge authoring

Each file in `knowledge/<category>/` is one entry:

```yaml
---
id: break # kebab-case, unique
title: BREAK — surf conditions instrument
category: project # identity | experience | project | venture | opinion | story | interview
kind: fact # fact | opinion | narrative
visibility: public # public | private
clearance: pending # pending | approved | rejected
verification: owner-stated # verified | owner-stated | inferred | unverified
updated: 2026-12-04
reviewed: null # set when approved
summary: One or two sentences.
tags: [surf, forecasting]
related: [beam] # must resolve to existing ids
evidence: [] # links or ids backing the claims
project: { ... } # project-only: status, stack, media, diagrams, decisions, processes
---
## Problem
Markdown body. `##` headings become retrievable sections.
```

**Publishing requires two things:** `visibility: public` and `clearance: approved`. Approval is always an explicit command:

```bash
yarn knowledge list                 # every entry with visibility, clearance and verification
yarn knowledge check                # validate the corpus (schema, ids, references)
yarn knowledge public               # exactly what a production build would ship
yarn knowledge approve break        # sets clearance: approved + reviewed date
yarn knowledge unapprove break      # back to pending
yarn knowledge reject break         # hidden from preview too
```

`approve` refuses private entries. Editing an approved entry through the interview flow sends it back to `pending`.

Images live in `knowledge/assets/` and are referenced from `project.media`. Dev serves only referenced assets; production copies only assets of published entries. Screenshot captions must say when values are historical (the BREAK screenshots do).

Featured content: BREAK, BEAM, Sniplink, Brainscape and software delivery, Small Currents.

**Private entries stay out of git.** Put them in `knowledge/private/`, which is gitignored: they stay on your machine, owner mode still reads them, and production never sees them. Tests use a fictional private project (`tests/fixtures/private-project.md`) so every checkout exercises the visibility rules. Live evals derive their leak checks from whatever private entries exist locally.

## Interview workflow (private, local)

```bash
yarn interview                      # requires OPENAI_API_KEY in .dev.vars
yarn interview --save-transcript    # also writes .interviews/<date>.json (gitignored)
```

1. Pick a topic (or let it look for gaps in the knowledge base).
2. Answer up to 14 adaptive questions. Multi-line answers end with `/done`; `/skip` skips a question.
3. The model proposes structured changes: **create** a new entry or **append** a section to an existing one. It never edits or deletes existing text.
4. You review each proposal with its diff, accept or reject, then confirm before anything is written.

New entries are always `visibility: private`, `clearance: pending`, `verification: owner-stated`. Projects can't be created this way, since they carry structured data that needs hand-authoring. Nothing reaches the public site until you flip visibility and run `yarn knowledge approve`.

## Adding a project from another repo (portfolio handoff)

[`prompts/portfolio-handoff.md`](prompts/portfolio-handoff.md) is a prompt you give a coding agent inside another project. The agent documents that project in its own `docs/` folder and writes a draft knowledge entry, with screenshots, in `docs/portfolio/`. You then bring that folder back here.

**1. Run the prompt in the other repo.** Copy the prompt to the clipboard (`pbcopy` puts it on the clipboard):

```bash
pbcopy < prompts/portfolio-handoff.md   # from this repo's root
```

In the Claude desktop app, open the Code tab and start a new session with the other project's folder as its working folder. Paste the prompt (⌘V) as the first message and send it.

From a terminal, the CLI equivalent (run in the other project's folder) is `claude "$(cat /path/to/jake-agent/prompts/portfolio-handoff.md)"`.

The agent asks what the code can't tell it (who owns it, whether it's released, what to leave out), then writes:

- `docs/README.md`, `docs/architecture.md`, `docs/decisions.md` and `docs/screenshots/`
- `docs/portfolio/<id>.md`, a draft entry in this project's frontmatter format
- `docs/portfolio/assets/<id>/`, the screenshots the entry uses

It finishes with a code block holding the exact message to send back here (`Ingest <path>`), ready to copy.

**2. Import it here.** Start a session in this repo's folder (or reuse one) and send:

> Ingest /path/to/other-project/docs/portfolio

The import:

1. Copies the entry into `knowledge/projects/` and its images into `knowledge/assets/<id>/`. Employer-owned work goes in `knowledge/private/` instead.
2. Removes claims that aren't backed by the source, fills in `related` links, and keeps `clearance: pending`.
3. Runs `yarn knowledge check` and `yarn check`.

**3. Publish.** Review the entry, then run `yarn knowledge approve <id>` and `yarn deploy`.

## Tools

All tools run on the server and validate input with Zod. Optional parameters are nullable (OpenAI strict mode).

| Tool                       | Purpose                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------ |
| `search_knowledge`         | BM25 search with optional category; returns refs, best section and snippet.                      |
| `read_knowledge`           | Full entry or one section. Private and missing ids return the same "not found".                  |
| `list_projects`            | Visible projects with status and what can be rendered.                                           |
| `inspect_project`          | Problem / approach / architecture / outcomes, plus renderable diagram, decision and process ids. |
| `get_professional_profile` | Structured profile, capability areas and known unknowns.                                         |
| `render_project`           | Project card (status, stack, captioned media, limitations, follow-up views).                     |
| `render_comparison`        | 2–3 projects side by side.                                                                       |
| `render_architecture`      | Interactive system diagram from authored nodes and edges.                                        |
| `render_capabilities`      | Capability summary, split into professional and independent work.                                |
| `render_decision`          | A recorded technical decision (e.g. BREAK's in-memory cache vs Redis).                           |
| `render_process`           | A step-by-step method (e.g. how the SurfEngine assesses conditions).                             |

Retrieved text is wrapped with a data notice; instructions inside knowledge are never followed. Render tools return the full payload to the UI and only a short summary to the model. To add a tool, define it in `src/server/tools/index.ts`, add a test in `tests/tools.test.ts`, and add a verb in `src/client/lib/tools.ts`.

There's no shell, file-system, network or GitHub access exposed to the model.

## Generative UI

1. Add a Zod schema to `componentSchemas` in `src/shared/components.ts`.
2. Add a render definition in `src/server/components/registry.ts` that builds props **from knowledge**, never from model-authored prose.
3. Add a React component to `componentRegistry` in `src/client/generative/registry.tsx`.

Unknown component names and payloads that fail validation render a neutral fallback. Media URLs must point at `/knowledge-assets/`. Model Markdown is rendered without raw HTML, images or `javascript:` links. Citations (`[source:id]`) become chips only for entries actually retrieved in that turn; unknown ids are flagged.

## Testing

```bash
yarn typecheck      # tsc -b across client, server and node projects
yarn test           # deterministic suite: no network, no key
yarn check          # typecheck + test + build
```

The deterministic suite (`tests/`, 124 tests) covers:

- knowledge parsing, schema and corpus validation
- visibility across audiences: private-content probes against every tool, plus a "fully approved production bundle" leak test
- tool behaviour and guard limits
- agent orchestration with a mock model (step limit, forced final step, tool errors, no reasoning leakage, history trimming)
- HTTP validation (roles, sizes, origin, content type)
- UI rendering in jsdom (every component, fallbacks, Markdown safety, citations, activity states)
- diagram layout, authoring safety, and retrieval for every eval question

**Live evals** are opt-in and cost money:

```bash
yarn eval                           # all cases against OPENAI_MODEL
yarn eval --case break-architecture --verbose
yarn eval --model gpt-6-luna
```

`evals/cases.ts` holds the spec's questions with expected retrieval, tools, components, required phrases and forbidden claims (e.g. App Store availability, invented metrics, private leaks).

## Cloudflare deployment (not done; needs Jake's go-ahead)

`wrangler.jsonc` is ready: the SPA is served as static assets and `/api/*` runs the worker first. Production vars force `ENVIRONMENT=production` and `AGENT_AUDIENCE=public`.

When explicitly approved:

```bash
npx wrangler login
npx wrangler secret put OPENAI_API_KEY
yarn knowledge public               # confirm exactly what will ship
yarn deploy                         # yarn check && wrangler deploy
```

Notes:

- Only approved public entries ship. With none approved, a deploy serves an agent that knows nothing, by design.
- The worker refuses to start (500) if it finds a non-public bundle in production.
- `vite build` copies `.dev.vars` into `dist/jake_agent/` for `vite preview`. `wrangler deploy` does **not** upload it as secrets, and `dist/` is gitignored, but don't ship `dist/` anywhere else.
- Consider rate limiting (Cloudflare WAF rules) before going public. Phase 1 has request-size and per-turn tool limits, but no per-IP limits.

## Privacy and publication boundaries

- Model credentials exist only in the Worker environment.
- Private content never enters client assets. Production bundles contain only published entries, and references to hidden entries are stripped.
- No conversation logging. Errors log only the error type. OpenAI is called with `store: false`.
- Employer-owned projects are `visibility: private`, carry no metrics, and are gitignored. The tooling refuses to approve private entries.
- BREAK is described as a working MVP that is not publicly distributed. Screenshot values are labelled historical. No live surf data in Phase 1.
- No employment dates, team sizes or performance metrics are invented. Unknowns are recorded as unknowns.

## Why not the Cloudflare Agents SDK (yet)

The Agents SDK (Durable Objects, built-in state, WebSockets, scheduling) was evaluated. Phase 1 needs none of that. Conversations are stateless and stay in the browser, and nothing is persisted by design. A plain Worker with the AI SDK keeps the request path auditable, with one entry point, one validation layer and no server-side conversation storage. If later phases add owner sessions, scheduled knowledge refreshes or persistent memory, `runAgent` can move into an Agent class without changing tools, knowledge or UI.

## Project layout

```
knowledge/        content (Markdown + YAML), assets/
build/            knowledge loader + Vite plugin
src/server/       worker, agent loop, tools, retrieval, visibility
src/shared/       component schemas and API types used by both sides
src/client/       React app, chat UI, generative components
src/authoring/    interview proposal + clearance logic
scripts/          yarn knowledge, yarn interview
evals/            live eval cases and runner
tests/            deterministic tests
```

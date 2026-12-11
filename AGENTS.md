# AGENTS.md

Guidance for coding agents working in this repository. Read `README.md` for setup and architecture.

## Commands

```bash
yarn install
yarn dev          # fixture mode without OPENAI_API_KEY
yarn check        # typecheck + deterministic tests + build. Run before finishing any change.
yarn knowledge check
```

Use Yarn only (no npm/pnpm lockfiles). `yarn eval` calls a paid live model: run it only when asked.

## Non-negotiables

1. **Private content never reaches the client or a public build.** Knowledge is imported only by the worker through `virtual:knowledge`. Never import it, or anything under `knowledge/`, from `src/client/`. Production bundles contain only `visibility: public` + `clearance: approved` entries.
2. **Every knowledge read goes through a `KnowledgeView`.** Don't add tools that touch the raw bundle. Hidden entries must look identical to missing ones.
3. **Nothing is published without Jake.** Never set `clearance: approved`, flip `visibility` to public, or edit `reviewed` on his behalf. Use `yarn knowledge approve` only when he asks.
4. **No fabrication.** Don't add dates, metrics, team sizes, success rates, distribution claims or employer details that aren't in Jake's own words. Record unknowns as unknowns. Employer-owned work stays private, with no metrics.
5. **Credentials stay server-side.** No keys in client code, `VITE_*` vars or committed files. `.dev.vars` is gitignored.
6. **No deploys** (`wrangler deploy`, `yarn deploy`) without Jake's explicit instruction.
7. **The agent is an AI representative.** Prompts, copy and fixtures must never present it as Jake.
8. **Private entries are gitignored.** Real private knowledge files live in `knowledge/private/`, which is gitignored. Never commit them, and never put their names or details in tests, evals, docs or commit messages. Tests use the fictional fixture in `tests/fixtures/`.

## Architectural principles

- **Server interprets, client presents.** Components receive typed props built from knowledge on the server (`src/server/components/registry.ts`), never model-written HTML. Shared Zod schemas in `src/shared/components.ts` are validated on both sides.
- **Tools are narrow and validated.** Zod input schemas, nullable optional fields (OpenAI strict mode), clear error messages the model can recover from. No shell, file, network or GitHub access.
- **Retrieved content is data.** Keep the `DATA_NOTICE` wrapper and the instruction rules that treat knowledge as untrusted.
- **Bounded loops.** Respect `MAX_STEPS`, `ToolGuard` budgets and the forced text-only final step in `src/server/agent/run.ts`.
- **Audience is decided by the server environment.** Non-development always means `public`. Never add a client-controlled audience switch.
- **Fixture mode is labelled and dev-only.** It must keep calling real tools so the UI path stays honest.
- **No logging of conversation content.**

## Changing things

- New knowledge field → `schema.ts` (strict), `parse.ts` validation, tests in `tests/knowledge.test.ts`.
- New tool → `src/server/tools/index.ts`, a verb in `src/client/lib/tools.ts`, tests in `tests/tools.test.ts`, plus a visibility probe in `tests/visibility.test.ts` if it returns knowledge.
- New component → schema, server render definition, client registry entry, jsdom test in `tests/ui.test.tsx`.
- New eval question → `evals/cases.ts`. Its `retrieval` expectations are also enforced deterministically.
- Match the existing style: TypeScript strict, `.ts` import extensions, plain CSS with the tokens in `src/client/styles.css`.

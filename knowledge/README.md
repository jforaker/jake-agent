# Knowledge base

Each `.md` file is one entry: YAML frontmatter (validated by `src/server/knowledge/schema.ts`) plus a markdown body.
`## ` headings split the body into retrievable sections.

Publication is by approval:

| visibility | clearance | public (production) | preview (dev) | owner (dev) |
| ---------- | --------- | ------------------- | ------------- | ----------- |
| public     | approved  | yes                 | yes           | yes         |
| public     | pending   | no                  | yes           | yes         |
| private    | any       | no                  | no            | yes         |
| any        | rejected  | no                  | no            | yes         |

Production builds physically exclude everything that is not `public` + `approved`.

Use `yarn knowledge list` to review status and `yarn knowledge approve <id>` to publish an entry.
Files and folders starting with `_` are ignored (e.g. drafts).

---
name: gortex-2-dirs
description: "Work in the . +2 dirs area — 20 symbols across 3 files (83% cohesion)"
---

# . +2 dirs

20 symbols | 3 files | 83% cohesion

## When to Use

Use this skill when working on files in:
- ``
- `src/script.ts`
- `test/script.test.ts`

## Key Files

| File | Symbols |
|------|---------|
| `` | stringify, split, slice |
| `src/script.ts` | name, v, id, out, source, ... |
| `test/script.test.ts` | dir, out, args, shim, runMktempShim, ... |

## Entry Points

- `test/script.test.ts::runMktempShim`
- `src/script.ts::pickEnv`
- `src/script.ts::safeId`

## Connected Communities

- **src +1 dirs · buildCommandScript** (1 cross-edges)

## How to Explore

```
analyze(operation:"communities", id:"community-13")
explore(operation:"context", task:"understand . +2 dirs", format:"gcx")
relations(operation:"usages", target:{symbol:"test/script.test.ts::runMktempShim"}, format:"gcx")
```

_`format: "gcx"` returns the [GCX1 compact wire format](../../docs/wire-format.md) — round-trippable, ~27% fewer tokens than JSON. Drop it for JSON output; agents using `@gortex/wire` or the Go `github.com/gortexhq/gcx-go` package decode either._

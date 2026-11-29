---
name: gortex-src-seedpnpmcopy
description: "Work in the src · seedPnpmCopy area — 15 symbols across 1 files (78% cohesion)"
---

# src · seedPnpmCopy

15 symbols | 1 files | 78% cohesion

## When to Use

Use this skill when working on files in:
- `src/seed.ts`

## Key Files

| File | Symbols |
|------|---------|
| `src/seed.ts` | target, seed, sub, pending, seedPnpmCopy, ... |

## Entry Points

- `src/seed.ts::seedPnpmCopy`
- `src/seed.ts::isEmpty`

## Connected Communities

- **src +1 dirs · buildCommandScript** (1 cross-edges)
- **test +2 dirs** (1 cross-edges)
- **. +1 dirs · cloneTree** (1 cross-edges)

## How to Explore

```
analyze(operation:"communities", id:"community-12")
explore(operation:"context", task:"understand src · seedPnpmCopy", format:"gcx")
relations(operation:"usages", target:{symbol:"src/seed.ts::seedPnpmCopy"}, format:"gcx")
```

_`format: "gcx"` returns the [GCX1 compact wire format](../../docs/wire-format.md) — round-trippable, ~27% fewer tokens than JSON. Drop it for JSON output; agents using `@gortex/wire` or the Go `github.com/gortexhq/gcx-go` package decode either._

---
name: gortex-1-dirs-clonetree
description: "Work in the . +1 dirs · cloneTree area — 15 symbols across 2 files (85% cohesion)"
---

# . +1 dirs · cloneTree

15 symbols | 2 files | 85% cohesion

## When to Use

Use this skill when working on files in:
- ``
- `src/seed.ts`

## Key Files

| File | Symbols |
|------|---------|
| `` | trim |
| `src/seed.ts` | seedBrowsersCopy, seed, dst, AT_FDCWD, copyDir, ... |

## Entry Points

- `src/seed.ts::seedBrowsersCopy`
- `src/seed.ts::cloneTree`

## Connected Communities

- **src · seedPnpmCopy** (1 cross-edges)

## How to Explore

```
analyze(operation:"communities", id:"community-14")
explore(operation:"context", task:"understand . +1 dirs · cloneTree", format:"gcx")
relations(operation:"usages", target:{symbol:"src/seed.ts::seedBrowsersCopy"}, format:"gcx")
```

_`format: "gcx"` returns the [GCX1 compact wire format](../../docs/wire-format.md) — round-trippable, ~27% fewer tokens than JSON. Drop it for JSON output; agents using `@gortex/wire` or the Go `github.com/gortexhq/gcx-go` package decode either._

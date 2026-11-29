---
name: gortex-1-dirs-macfreemembytes
description: "Work in the . +1 dirs · macFreeMemBytes area — 7 symbols across 2 files (92% cohesion)"
---

# . +1 dirs · macFreeMemBytes

7 symbols | 2 files | 92% cohesion

## When to Use

Use this skill when working on files in:
- ``
- `src/limiter.ts`

## Key Files

| File | Symbols |
|------|---------|
| `` | match |
| `src/limiter.ts` | label, macFreeMemBytes, pages, out, pageSize, ... |

## Entry Points

- `src/limiter.ts::macFreeMemBytes`
- `src/limiter.ts::pages`

## How to Explore

```
analyze(operation:"communities", id:"community-7")
explore(operation:"context", task:"understand . +1 dirs · macFreeMemBytes", format:"gcx")
relations(operation:"usages", target:{symbol:"src/limiter.ts::macFreeMemBytes"}, format:"gcx")
```

_`format: "gcx"` returns the [GCX1 compact wire format](../../docs/wire-format.md) — round-trippable, ~27% fewer tokens than JSON. Drop it for JSON output; agents using `@gortex/wire` or the Go `github.com/gortexhq/gcx-go` package decode either._

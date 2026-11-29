---
name: gortex-1-dirs-admissionblock
description: "Work in the . +1 dirs · admissionBlock area — 6 symbols across 2 files (84% cohesion)"
---

# . +1 dirs · admissionBlock

6 symbols | 2 files | 84% cohesion

## When to Use

Use this skill when working on files in:
- ``
- `src/limiter.ts`

## Key Files

| File | Symbols |
|------|---------|
| `` | toFixed |
| `src/limiter.ts` | l, ResourceReading, r, admissionBlock, ResourceProbe |

## Entry Points

- `src/limiter.ts::admissionBlock`

## How to Explore

```
analyze(operation:"communities", id:"community-5")
explore(operation:"context", task:"understand . +1 dirs · admissionBlock", format:"gcx")
relations(operation:"usages", target:{symbol:"src/limiter.ts::admissionBlock"}, format:"gcx")
```

_`format: "gcx"` returns the [GCX1 compact wire format](../../docs/wire-format.md) — round-trippable, ~27% fewer tokens than JSON. Drop it for JSON output; agents using `@gortex/wire` or the Go `github.com/gortexhq/gcx-go` package decode either._

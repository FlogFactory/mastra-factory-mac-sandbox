---
name: gortex-1-dirs-constructor-limiter
description: "Work in the . +1 dirs · constructor · . · limiter area — 6 symbols across 2 files (64% cohesion)"
---

# . +1 dirs · constructor · . · limiter

6 symbols | 2 files | 64% cohesion

## When to Use

Use this skill when working on files in:
- ``
- `src/limiter.ts`

## Key Files

| File | Symbols |
|------|---------|
| `` | isInteger |
| `src/limiter.ts` | constructor, ResourceLimiterOptions, AdmissionLimits, defaultAdmission, o |

## Entry Points

- `src/limiter.ts::ResourceLimiter.constructor`
- `src/limiter.ts::defaultAdmission`

## Connected Communities

- **. +1 dirs · start** (1 cross-edges)
- **src · freeDiskBytes** (1 cross-edges)

## How to Explore

```
analyze(operation:"communities", id:"community-3")
explore(operation:"context", task:"understand . +1 dirs · constructor · . · limiter", format:"gcx")
relations(operation:"usages", target:{symbol:"src/limiter.ts::ResourceLimiter.constructor"}, format:"gcx")
```

_`format: "gcx"` returns the [GCX1 compact wire format](../../docs/wire-format.md) — round-trippable, ~27% fewer tokens than JSON. Drop it for JSON output; agents using `@gortex/wire` or the Go `github.com/gortexhq/gcx-go` package decode either._

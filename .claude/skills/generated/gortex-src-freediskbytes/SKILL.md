---
name: gortex-src-freediskbytes
description: "Work in the src · freeDiskBytes area — 6 symbols across 1 files (65% cohesion)"
---

# src · freeDiskBytes

6 symbols | 1 files | 65% cohesion

## When to Use

Use this skill when working on files in:
- `src/limiter.ts`

## Key Files

| File | Symbols |
|------|---------|
| `src/limiter.ts` | freeDiskBytes, path, s, p, hostProbe, ... |

## Entry Points

- `src/limiter.ts::freeDiskBytes`
- `src/limiter.ts::hostProbe`

## Connected Communities

- **. +1 dirs · macFreeMemBytes** (1 cross-edges)

## How to Explore

```
analyze(operation:"communities", id:"community-6")
explore(operation:"context", task:"understand src · freeDiskBytes", format:"gcx")
relations(operation:"usages", target:{symbol:"src/limiter.ts::freeDiskBytes"}, format:"gcx")
```

_`format: "gcx"` returns the [GCX1 compact wire format](../../docs/wire-format.md) — round-trippable, ~27% fewer tokens than JSON. Drop it for JSON output; agents using `@gortex/wire` or the Go `github.com/gortexhq/gcx-go` package decode either._

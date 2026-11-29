---
name: gortex-src-1-dirs-seatbeltfactorysandbox
description: "Work in the src +1 dirs · seatbeltFactorySandbox area — 18 symbols across 5 files (80% cohesion)"
---

# src +1 dirs · seatbeltFactorySandbox

18 symbols | 5 files | 80% cohesion

## When to Use

Use this skill when working on files in:
- `src/factory.ts`
- `src/limiter.ts`
- `src/sandbox.ts`
- `test/factory.test.ts`
- `test/limiter.test.ts`

## Key Files

| File | Symbols |
|------|---------|
| `src/factory.ts` | options, l, isLimiter, limiter, SeatbeltFactorySandboxOptions, ... |
| `src/limiter.ts` | ExecutionLimiter, ResourceLimiter |
| `src/sandbox.ts` | SeatbeltSandboxOptions |
| `test/factory.test.ts` | custom.acquire |
| `test/limiter.test.ts` | quiet, l.probe, l.probe, l.probe, l.probe |

## Entry Points

- `src/factory.ts::seatbeltFactorySandbox`

## Connected Communities

- **src · freeDiskBytes** (1 cross-edges)

## How to Explore

```
analyze(operation:"communities", id:"community-0")
explore(operation:"context", task:"understand src +1 dirs · seatbeltFactorySandbox", format:"gcx")
relations(operation:"usages", target:{symbol:"src/factory.ts::seatbeltFactorySandbox"}, format:"gcx")
```

_`format: "gcx"` returns the [GCX1 compact wire format](../../docs/wire-format.md) — round-trippable, ~27% fewer tokens than JSON. Drop it for JSON output; agents using `@gortex/wire` or the Go `github.com/gortexhq/gcx-go` package decode either._

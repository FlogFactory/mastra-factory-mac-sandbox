---
name: gortex-src-1-dirs-buildcommandscript
description: "Work in the src +1 dirs · buildCommandScript area — 21 symbols across 4 files (86% cohesion)"
---

# src +1 dirs · buildCommandScript

21 symbols | 4 files | 86% cohesion

## When to Use

Use this skill when working on files in:
- ``
- `src/limiter.ts`
- `src/sandbox.ts`
- `src/script.ts`

## Key Files

| File | Symbols |
|------|---------|
| `` | filter, replace, entries, map |
| `src/limiter.ts` | snapshot |
| `src/sandbox.ts` | home, defaultDenyRead |
| `src/script.ts` | path, s, shq, env, timeoutSecs, ... |

## Entry Points

- `src/sandbox.ts::defaultDenyRead`
- `src/script.ts::buildEnvExports`
- `src/script.ts::buildReadProbeScript`
- `src/script.ts::buildCommandScript`

## How to Explore

```
analyze(operation:"communities", id:"community-2")
explore(operation:"context", task:"understand src +1 dirs · buildCommandScript", format:"gcx")
relations(operation:"usages", target:{symbol:"src/sandbox.ts::defaultDenyRead"}, format:"gcx")
```

_`format: "gcx"` returns the [GCX1 compact wire format](../../docs/wire-format.md) — round-trippable, ~27% fewer tokens than JSON. Drop it for JSON output; agents using `@gortex/wire` or the Go `github.com/gortexhq/gcx-go` package decode either._

---
name: gortex-1-dirs-constructor-sandbox
description: "Work in the . +1 dirs · constructor · . · sandbox area — 24 symbols across 2 files (92% cohesion)"
---

# . +1 dirs · constructor · . · sandbox

24 symbols | 2 files | 92% cohesion

## When to Use

Use this skill when working on files in:
- ``
- `src/sandbox.ts`

## Key Files

| File | Symbols |
|------|---------|
| `` | endsWith, startsWith |
| `src/sandbox.ts` | rp, p, within, real, SandboxIsolationError, ... |

## Entry Points

- `src/sandbox.ts::SeatbeltSandbox.constructor`
- `src/sandbox.ts::within`

## Connected Communities

- **. +2 dirs** (2 cross-edges)
- **src +1 dirs · buildCommandScript** (1 cross-edges)

## How to Explore

```
analyze(operation:"communities", id:"community-10")
explore(operation:"context", task:"understand . +1 dirs · constructor · . · sandbox", format:"gcx")
relations(operation:"usages", target:{symbol:"src/sandbox.ts::SeatbeltSandbox.constructor"}, format:"gcx")
```

_`format: "gcx"` returns the [GCX1 compact wire format](../../docs/wire-format.md) — round-trippable, ~27% fewer tokens than JSON. Drop it for JSON output; agents using `@gortex/wire` or the Go `github.com/gortexhq/gcx-go` package decode either._

---
name: gortex-1-dirs-start
description: "Work in the . +1 dirs · start area — 24 symbols across 2 files (81% cohesion)"
---

# . +1 dirs · start

24 symbols | 2 files | 81% cohesion

## When to Use

Use this skill when working on files in:
- ``
- `src/sandbox.ts`

## Key Files

| File | Symbols |
|------|---------|
| `` | includes, catch, warn |
| `src/sandbox.ts` | copy, extraProfile, exclude, start, sb, ... |

## Entry Points

- `src/sandbox.ts::SeatbeltSandbox.start`
- `src/sandbox.ts::excludeFromSessionRoot`

## Connected Communities

- **test +2 dirs** (2 cross-edges)
- **. +1 dirs · seatbeltLiteral** (2 cross-edges)
- **. +2 dirs** (2 cross-edges)
- **. +1 dirs · cloneTree** (1 cross-edges)
- **src · seedPnpmCopy** (1 cross-edges)

## How to Explore

```
analyze(operation:"communities", id:"community-9")
explore(operation:"context", task:"understand . +1 dirs · start", format:"gcx")
relations(operation:"usages", target:{symbol:"src/sandbox.ts::SeatbeltSandbox.start"}, format:"gcx")
```

_`format: "gcx"` returns the [GCX1 compact wire format](../../docs/wire-format.md) — round-trippable, ~27% fewer tokens than JSON. Drop it for JSON output; agents using `@gortex/wire` or the Go `github.com/gortexhq/gcx-go` package decode either._

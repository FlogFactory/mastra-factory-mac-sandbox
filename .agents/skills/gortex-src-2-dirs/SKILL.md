---
name: gortex-src-2-dirs
description: "Work in the src +2 dirs area — 28 symbols across 4 files (84% cohesion)"
---

# src +2 dirs

28 symbols | 4 files | 84% cohesion

## When to Use

Use this skill when working on files in:
- ``
- `src/limiter.ts`
- `src/sandbox.ts`
- `test/isolation.test.ts`

## Key Files

| File | Symbols |
|------|---------|
| `` | delete |
| `src/limiter.ts` | release |
| `src/sandbox.ts` | command, sb, t, ms, r, ... |
| `test/isolation.test.ts` | script, script, script, sh, sh, ... |

## Entry Points

- `test/isolation.test.ts::sh_L264`
- `test/isolation.test.ts::sh_L392`
- `test/isolation.test.ts::sh_L500`
- `src/sandbox.ts::SeatbeltSandbox.executeCommand`
- `src/limiter.ts::release@184`

## Connected Communities

- **src +1 dirs · buildCommandScript** (3 cross-edges)
- **. +2 dirs** (1 cross-edges)
- **test +2 dirs** (1 cross-edges)

## How to Explore

```
analyze(operation:"communities", id:"community-1")
explore(operation:"context", task:"understand src +2 dirs", format:"gcx")
relations(operation:"usages", target:{symbol:"test/isolation.test.ts::sh_L264"}, format:"gcx")
```

_`format: "gcx"` returns the [GCX1 compact wire format](../../docs/wire-format.md) — round-trippable, ~27% fewer tokens than JSON. Drop it for JSON output; agents using `@gortex/wire` or the Go `github.com/gortexhq/gcx-go` package decode either._

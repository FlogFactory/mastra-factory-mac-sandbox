---
name: gortex-1-dirs-seatbeltliteral
description: "Work in the . +1 dirs · seatbeltLiteral area — 5 symbols across 2 files (77% cohesion)"
---

# . +1 dirs · seatbeltLiteral

5 symbols | 2 files | 77% cohesion

## When to Use

Use this skill when working on files in:
- ``
- `src/sandbox.ts`

## Key Files

| File | Symbols |
|------|---------|
| `` | replaceAll |
| `src/sandbox.ts` | seatbeltLiteral, browsersDir, browserSeedProfile, p |

## Entry Points

- `src/sandbox.ts::browserSeedProfile`
- `src/sandbox.ts::seatbeltLiteral`

## How to Explore

```
analyze(operation:"communities", id:"community-11")
explore(operation:"context", task:"understand . +1 dirs · seatbeltLiteral", format:"gcx")
relations(operation:"usages", target:{symbol:"src/sandbox.ts::browserSeedProfile"}, format:"gcx")
```

_`format: "gcx"` returns the [GCX1 compact wire format](../../docs/wire-format.md) — round-trippable, ~27% fewer tokens than JSON. Drop it for JSON output; agents using `@gortex/wire` or the Go `github.com/gortexhq/gcx-go` package decode either._

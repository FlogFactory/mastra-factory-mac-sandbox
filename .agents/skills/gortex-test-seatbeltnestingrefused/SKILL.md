---
name: gortex-test-seatbeltnestingrefused
description: "Work in the test · seatbeltNestingRefused area — 3 symbols across 1 files (100% cohesion)"
---

# test · seatbeltNestingRefused

3 symbols | 1 files | 100% cohesion

## When to Use

Use this skill when working on files in:
- `test/isolation.test.ts`

## Key Files

| File | Symbols |
|------|---------|
| `test/isolation.test.ts` | stderr, err, seatbeltNestingRefused |

## Entry Points

- `test/isolation.test.ts::seatbeltNestingRefused`

## How to Explore

```
analyze(operation:"communities", id:"community-18")
explore(operation:"context", task:"understand test · seatbeltNestingRefused", format:"gcx")
relations(operation:"usages", target:{symbol:"test/isolation.test.ts::seatbeltNestingRefused"}, format:"gcx")
```

_`format: "gcx"` returns the [GCX1 compact wire format](../../docs/wire-format.md) — round-trippable, ~27% fewer tokens than JSON. Drop it for JSON output; agents using `@gortex/wire` or the Go `github.com/gortexhq/gcx-go` package decode either._

---
name: gortex-test-2-dirs
description: "Work in the test +2 dirs area — 20 symbols across 5 files (80% cohesion)"
---

# test +2 dirs

20 symbols | 5 files | 80% cohesion

## When to Use

Use this skill when working on files in:
- ``
- `src/limiter.ts`
- `test/factory.test.ts`
- `test/isolation.test.ts`
- `test/limiter.test.ts`

## Key Files

| File | Symbols |
|------|---------|
| `` | push, splice, reject, then, indexOf, ... |
| `src/limiter.ts` | acquire, req, Lease, Waiter, SlotRequest |
| `test/factory.test.ts` | release |
| `test/isolation.test.ts` | l, r.onStdout |
| `test/limiter.test.ts` | l.onBlocked, priority, r, take, id |

## Entry Points

- `test/isolation.test.ts::r.onStdout@100`
- `test/limiter.test.ts::take`
- `test/limiter.test.ts::l.onBlocked@53`
- `src/limiter.ts::ResourceLimiter.acquire`

## Connected Communities

- **src +2 dirs** (1 cross-edges)

## How to Explore

```
analyze(operation:"communities", id:"community-4")
explore(operation:"context", task:"understand test +2 dirs", format:"gcx")
relations(operation:"usages", target:{symbol:"test/isolation.test.ts::r.onStdout@100"}, format:"gcx")
```

_`format: "gcx"` returns the [GCX1 compact wire format](../../docs/wire-format.md) — round-trippable, ~27% fewer tokens than JSON. Drop it for JSON output; agents using `@gortex/wire` or the Go `github.com/gortexhq/gcx-go` package decode either._

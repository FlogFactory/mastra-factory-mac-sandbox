# Mastra Factory macOS sandbox

A session sandbox for self-hosted Mastra Factory, built on macOS Seatbelt.

## Language

**Seed**:
A directory the host fills outside any sandbox, which sessions can't read.
_Avoid_: shared cache, template

**Session copy**:
A session's own clone of a seed.
_Avoid_: session seed, cache copy

**Session root**:
The host directory that holds everything one session has on disk: its git repo, worktree and session copies.
_Avoid_: sandbox dir, workspace

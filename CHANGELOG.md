# Changelog

All notable changes to this package. It follows [Semantic Versioning](https://semver.org).

## 0.3.7 (2026-12-10)

- Dependency update: `@ai-hero/sandcastle` 0.19.0 (from 0.18.0). Sandcastle's 0.19.0 changes are in its Docker, Podman, Vercel, Sprites, E2B, Modal and Daytona providers, `sandcastle init`, and validation of agent-provider config keys, none of which this package uses. Its Seatbelt provider and `createSandbox()` are unchanged, so sessions behave as before.
- Dependency update: `@mastra/core` 1.89.0 and `@mastra/factory` 0.34.0. Peer dependency ranges are unchanged.

## 0.3.6 (2026-12-06)

- Security fix: `destroy()` moves the sandbox's private `HOME` and `TMPDIR` to a path commands can't write before deleting them, so a process left over from a command can't steer the delete outside the session.
- Security fix (`pnpmSeed`): when re-seeding, the host no longer clones or recursively deletes inside the session's `.pnpm`, which sandboxed commands can write. Trees are built and deleted in the session root and only renamed in or out.

## 0.3.5 (2026-12-04)

- `provider` is now `local` (was `sandcastle-seatbelt`). Factory roots a session from `workingDirectory` when it builds the session's workspace only for a `local` provider, so 0.3.4's change didn't reach it: a session whose workspace was reused still kept an empty root, and `submit_plan` still failed with "this session has no workspace root". Commands run on this host and its paths are host paths, so `local` is accurate.

## 0.3.4 (2026-12-04)

- `workingDirectory` is set when the sandbox is constructed, to the worktree Sandcastle will create (`<sessionRoot>/.sandcastle/worktrees/session-<id>`), instead of only after `start()`. Factory reads it when it builds a session's workspace, before the sandbox starts, to set the session's workspace root. Without it the root was set only once, lazily, and a session that reused that workspace kept an empty root, so `submit_plan` failed with "this session has no workspace root". `start()` now refuses to run if Sandcastle created the worktree anywhere else.

## 0.3.3 (2026-12-03)

- Dependency update: `@ai-hero/sandcastle` 0.15.0 (from 0.14.1). `browserSeed` now uses Sandcastle's `seatbelt({ machServices })` (`register: ["org.chromium.*"]`, `lookup: ["org.chromium.Chromium.MachPortRendezvousServer.*"]`) instead of the `extraProfile` patch, so a seeded session starts on stock Sandcastle and no consumer patch is needed. The lookup rule is narrower than before (the rendezvous server only) and the register rule wider (`org.chromium.*`), as Sandcastle's live Chromium run required. The `extraProfile` probe and the `SandboxIsolationError` it raised on an unpatched provider are gone, and so is the extra write-deny on `.browsers`: a read-only mount is already write-protected. Run the browser with `--no-sandbox`. Sandcastle 0.15.0 also denies the Podman machine API socket.
- Dependency update: `@ai-hero/sandcastle` 0.18.0 (from 0.15.0). Sandcastle's `seatbelt()` now ships its own `mktemp` shim (0.16.1), so this package's shim, its `<sessionRoot>/.bin` dir and that read-only mount are gone. Behaviour is the same: bare `mktemp`, `mktemp -d` and `mktemp -t prefix` land in the private `TMPDIR`, and other calls run unchanged. Each command still puts the shim's dir first on `PATH` after its env, so a caller-set `PATH` can't drop it. Also new since 0.3.2's Sandcastle 0.14.1: streamed output (`onStdout`) splits lines only at `\n` (0.14.2), so a `\r` or an unescaped U+2028/U+2029 no longer cuts a line in two; when `git status` fails at `destroy()`, the worktree is kept and reported in `preservedWorktreePath` instead of being removed (0.16.0); and errors are Sandcastle's own classes, not wrapped in Effect's `FiberFailure` (0.16.0). Sandcastle 0.17.0 and 0.18.0 change only its agent providers, which this package doesn't use.
- Commands run under `/bin/bash --norc`. With its stdin a socket, as Node's pipes are on macOS, bash sourced `~/.bashrc` before every command, and a session can write its own `HOME`, so a planted `.bashrc` ran first and could move `PATH` before the shim dir was put back in front.

## 0.3.2 (2026-11-29)

- Dependency update: `@ai-hero/sandcastle` 0.14.1 (from 0.14.0). Sessions now get seatbelt's private home and temp dirs removed when a run is interrupted, and a repo's real path is resolved at run start so macOS `/tmp`-style symlinks work. `extraProfile` is still not upstream, so a seeded `browserSeed` session still needs the consumer's patch and `start()` still refuses with `SandboxIsolationError` without it.

## 0.3.1 (2026-11-25)

- Dependency update: `@mastra/core` 1.86.0 and `@mastra/factory` 0.31.0. Peer dependency ranges are unchanged.

## 0.3.0 (2026-11-24)

- New `browserSeed` option: headless Chromium for sessions. Each session gets a copy-on-write clone of a host-filled Playwright `browsers/` dir at `<sessionRoot>/.browsers`, mounted read-only, and Playwright finds it through `PLAYWRIGHT_BROWSERS_PATH`; `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` stops a session without the seed from downloading a browser. The seed is never mounted, a seed overlapping a deny path is refused, and an unusable seed is reported once on `start()` while the session still runs. Chromium needs its Mach rendezvous port, so a seeded session's profile gains two `mach-register`/`mach-lookup` rules through Sandcastle's `seatbelt({ extraProfile })`. That option is not in `@ai-hero/sandcastle@0.14.0` (it needs the consumer's patch); without it `start()` refuses with a clear `SandboxIsolationError` instead of letting Chromium hang. See `THREAT_MODEL.md` for the accepted risk of the shared Mach prefix.

## 0.2.1 (2026-11-23)

- Fix: `mktemp` failed inside sessions ("mkstemp failed on /var/folders/… Operation not permitted"), which broke anything that shells out to it — in Factory 0.30 that is the Changes panel's diffs and file contents. macOS `mktemp` ignores `$TMPDIR` when no template is given and writes to the per-user temp dir, which the sandbox denies. Each session now gets a read-only `mktemp` shim at `<sessionRoot>/.bin`, put first on `PATH`; bare `mktemp`, `mktemp -d` and `mktemp -t prefix` create their file in the session's private `TMPDIR`, and an explicit template, `-p`, `--suffix` or `--` is handed to the system `mktemp` unchanged. No new write access: the shim dir is mounted read-only and the shared per-user temp dir stays denied.

## 0.2.0 (2026-11-23)

- Fix: `pnpm install` failed in every session with `ERR_PNPM_STORE_DIR_OPEN_OPERATION_LOCK` ("Operation not permitted"). pnpm 12 keeps its lock dirs in `$XDG_RUNTIME_DIR`, else a hard-coded `/tmp`, which the sandbox can't write. Every command now gets `XDG_RUNTIME_DIR` set to its private `TMPDIR`. No new write access.
- New `pnpmSeed` option: warm pnpm stores. Each session gets a copy-on-write clone of a host-filled pnpm store and metadata cache at `<sessionRoot>/.pnpm`, so its first `pnpm install` reuses packages instead of downloading them all, and the store no longer takes gigabytes of real disk per session. `store/` and `cache/` are cloned and published one at a time, so a subtree the seed could not provide is retried on the next start instead of being mistaken for an existing copy, and a seed that cannot be used is reported on `start()` rather than leaving the session cold without a trace. Measured in a real session on a 1,009-package workspace: `pnpm install` went from 3m 2.5s (and 2.4 GB of store per session) to 3.9s, plus 7.4s to clone at start, with next to no extra disk.

## 0.1.1 (2026-11-22)

- README: the comparison table leads with this package and lists the template default before Mastra's Seatbelt mode, with status markers.
- Tests: the macOS isolation tests skip with a clear reason when they're already inside a Seatbelt sandbox that refuses to nest (for example a Factory session), instead of failing. They never skip in CI.
- Releases are published from GitHub Actions with npm trusted publishing, so each version carries npm provenance.

## 0.1.0 (2026-11-22)

First version.

- `seatbeltFactorySandbox(options)`: a Mastra Factory `sandbox` callback.
- `SeatbeltSandbox`: a `MastraSandbox` that runs every command through Sandcastle's Seatbelt provider. Writes only in the session worktree; deny-by-default reads; per-command env on stdin; allow-listed env; open network.
- Fails closed: `start()` proves `~/.ssh`, other credential stores, the server's `.env`, `factoryDirs` and `denyRead` are unreadable, or refuses to start.
- `ResourceLimiter`: an optional in-process execution slot with free memory, free disk and load admission checks, behind the `ExecutionLimiter` interface.
- Unit tests, and macOS integration tests for the isolation table.

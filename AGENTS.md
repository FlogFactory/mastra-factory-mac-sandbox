# AGENTS.md

`mastra-factory-mac-sandbox` is a small TypeScript library: a Sandcastle + macOS Seatbelt session sandbox for self-hosted Mastra Factory. Factory owners drop it into their `src/mastra/sandbox.ts`. It is a security boundary, so isolation comes before convenience.

## Layout

- `src/sandbox.ts`: `SeatbeltSandbox`, the `MastraSandbox` that runs every command through Sandcastle's Seatbelt provider.
- `src/factory.ts`: `seatbeltFactorySandbox()`, the one-call Factory `sandbox` callback.
- `src/limiter.ts`: the `ExecutionLimiter` interface and the in-process `ResourceLimiter` (memory, disk, load admission).
- `src/session-root.ts`: one session's on-disk layout: every path (session root, branch, worktree, session copies), known without touching disk; creating the session root's git repo; the copy excludes; and the check that Sandcastle's worktree is the announced one.
- `src/private-dirs.ts`: moves Sandcastle's private `HOME` and `TMPDIR` out of commands' reach before they are deleted.
- `src/script.ts`: pure helpers that build the bash script and env exports.
- `src/command-run.ts`: how those scripts are run (`runCommand`, `runScript`): the bash wrapper, env on stdin, line callbacks and the inferred timeout, over an internal command runner.
- `src/seed.ts`: everything one seed needs (`pnpmSeed`, `browserSeed`): path validation, the one-call APFS clone of a host-filled directory into a session, and the mounts, env and Mach services that follow.
- `src/deny-read.ts`: the deny-read policy: default deny paths, real-path resolution, overlap refusal, the start-up probe and its fail-closed verdict, and `SandboxIsolationError`.
- `src/index.ts`: the public API. Anything exported here is public; change it only when the issue asks.
- Tests: `test/`, using `node:test`. `isolation.test.ts` runs only on macOS and proves the isolation table against real Seatbelt, using temporary fixture dirs; the rest are unit tests that run anywhere.
- Docs: `README.md`, `GLOSSARY.md`, `THREAT_MODEL.md`, `SECURITY.md`, `CHANGELOG.md`.

## Commands

Node 22.18 or later (TypeScript runs directly through Node's type stripping). Install with `npm ci`.

- `npm test`: all tests. The macOS isolation tests need network (`git clone`, `npm view`). Run it before opening a PR.
  - Inside a Factory session the isolation tests skip themselves: macOS won't nest Seatbelt, so they can't run in Factory's own sandbox. CI's `Isolation tests (macOS)` job is the proof for a change; check it passed on the PR's head. Never work around the skip (no weaker profile, no running outside the sandbox).
- `npm run check`: typecheck (`tsc --noEmit`). Run it before opening a PR.
- `npm run build`: compile to `dist/` for publishing.

These are the only commands. Don't add tools or dependencies unless the issue asks for them.

## Conventions

- ESM, strict TypeScript, erasable syntax only (no enums, no parameter properties); relative imports end in `.ts`.
- Match the surrounding code; there is no formatter. Comments explain why, not what.
- Never weaken isolation to make a test pass. A change that widens what a command can read, write or see needs a matching update to `THREAT_MODEL.md` and an isolation test.
- Never put secrets in argv, logs or test output. Tests use fixture secrets in temporary dirs, never real credential files.
- When behaviour changes, update its docs and `CHANGELOG.md`, and add or adjust a test in the same change.
- Keep changes to what the issue asks for; mention anything else you notice in the PR instead of changing it.

## Sessions

<!-- Keep this section as is: these are the Factory's instructions to every session. -->

- Sessions run in a sandbox that can write only inside the worktree and `$TMPDIR`. Never write to `/tmp` (it fails with "Operation not permitted"); pipe output instead, or use `$TMPDIR`.
- Read an issue with `gh issue view` and `--json title,body,labels,comments`. With `--comments` alone, `gh` prints only the comments when its output is piped, so an issue without comments reads as empty.
- The worktree is a shallow clone of the default branch. Before reading history (`git log`, `git blame`, `git log -S`), run `git fetch --unshallow --filter=blob:none origin`; past file contents then load on demand.

## How to work

<!-- Keep this section as is: it hooks the Factory's skills into plans. -->

- **Plans name the skill the build follows.**
  - A bug: `diagnosing-bugs`. The plan includes the reproduction command, its failing output, and the ranked hypotheses.
  - New or changed behaviour: `tdd`. The plan names the seams under test.
  - A new module or a changed interface: `codebase-design`, and only then.
- Write the pull request with `file-pr`.
- Use the terms in `GLOSSARY.md` if the repo has one. If your change adds a domain term, add it there in the same PR, in the format the `domain-modeling` skill gives.
- Read the ADRs in `docs/adr/` that touch the area you're changing. If your change contradicts one, say so in the plan and the PR. Add an ADR only for a decision that is hard to reverse, surprising without context, and the result of a real trade-off.

## Don't touch

- `LICENSE`, `SECURITY.md`, `.github/workflows/`, `package-lock.json` (except through `npm install` when the issue adds a dependency), `dist/`.

## Releasing

The owner releases; agents don't push tags or publish. A release PR only bumps `version` in `package.json` and `package-lock.json` (`npm version <x.y.z> --no-git-tag-version`) and turns the CHANGELOG's `Unreleased` heading into `## <x.y.z> (<date>)`. After it merges, the owner pushes the tag `v<x.y.z>`, and `.github/workflows/release.yml` verifies on macOS and publishes to npm once the owner approves.

## Dependency updates

Dependabot checks npm daily and GitHub Actions weekly, skipping releases under 7 days old (`.github/dependabot.yml`), and opens PRs for `@ai-hero/sandcastle` on its own, the `@mastra/*` packages together, TypeScript tooling together, and GitHub Actions together. `peerDependencies` ranges are a compatibility promise: a Mastra update must not narrow them, and they're widened deliberately when a new Mastra major is supported. A `@ai-hero/sandcastle` bump changes what users install, so it needs a CHANGELOG entry and a patch release.

## Pull requests

<!-- Keep this section as is: it is how the owner and the weekly harness review read your work. -->

- One issue per PR. Reference the issue (`Fixes #N`) in the description.
- `main` is protected: a PR needs an approving review from the owner, who merges.
- To show a screenshot in the description or a comment, commit the image and embed it:
  - Commit it and push it, on the PR branch if it belongs on `main`. A one-off verification screenshot doesn't belong there: commit it on top of the repo's `factory-assets` branch, which is never merged, under a folder named for the issue, and push that branch.
    - If `git ls-remote --exit-code --heads origin factory-assets` finds nothing, create the branch: with your PR work committed, `git switch --orphan factory-assets`, commit only the image under the issue's folder, then `git push -u origin factory-assets`. Otherwise `git fetch origin factory-assets`, `git switch -c factory-assets FETCH_HEAD`, and commit on top.
  - Embed it as `![alt](https://github.com/<owner>/<repo>/raw/<commit sha>/<path>)`, pinned to the commit SHA, not a branch name.
  - Don't use `raw.githubusercontent.com` URLs or `gh … --attach`: neither works with the session's App token in a private repo.
  - Images show only to viewers signed in to GitHub, in a browser; email notifications don't show them.
- End the description with a `## Harness notes` section: what in the Factory's harness got in your way in this session (a command the sandbox refused, a tool that failed, a skill or instruction you had to work around, a step you retried), one bullet each, or `None.` The factory's weekly harness review collects these.

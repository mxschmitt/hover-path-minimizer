# HoverPath Lab

An experiment for testing and minimizing pointer paths across hover-driven UI challenges.

## What This Experiment Does

This project contains a set of hover interaction scenarios and an end-to-end test that:

1. Records the mouse path used to solve each scenario.
2. Replays that path to verify it is reproducible.
3. Removes non-essential `mousemove` events.
4. Verifies the cleaned path is still valid.
5. Checks 1-minimality (removing any remaining move breaks the solution).

The goal is to find the smallest replayable hover path for each challenge.

## Core Logic (Where It Lives)

- `tests/hover-minimal-path.spec.ts`
  - Recorder injection (`RECORDER_SCRIPT`)
  - Event compaction (`compactEvents`)
  - Deterministic replay (`replayRecording`)
  - Move minimization loop (`minimizeMoves`)
  - 1-minimality verification
- `src/scenarios/*.tsx`
  - Scenario-specific hover behavior and unlock logic (the system under test)
- `src/scenarios/index.ts`
  - Scenario registry and metadata
- `tools/record.ts`
  - Separate CDP-based recording/analysis utility for frame diffs and replay script generation

## Why It Might Be Useful

- Regression testing for complex hover interactions.
- Building robust deterministic replays for UI automation.
- Isolating the minimum pointer movements required for an interaction.
- Debugging fragile hover flows (menus, timed hovers, sequence hovers).

## Limitations

- Coordinate-based replay is sensitive to layout/viewport changes.
- Hover behavior may vary by browser, OS, and rendering timing.
- Dynamic UIs can introduce flakiness without strict state reset.
- This experiment focuses on mouse interactions, not touch/pen input.
- Minimality here is local and event-based, not a mathematically global shortest-path proof.

## When To Use It

Use this when:

- You need confidence that hover-dependent UX is still interactable.
- You want a compact reproducible path for a known flow.
- You are investigating flaky hover regressions.

Do not rely on it alone when:

- Layout is highly responsive and coordinates shift significantly.
- Accessibility flows require keyboard-first testing.
- You need production-grade behavior guarantees across all device classes.

## Local Development

```bash
npm ci
npm run dev
```

Run E2E tests:

```bash
npm run test:e2e
```

## CI

GitHub Actions runs Playwright E2E tests via:

- `.github/workflows/playwright-e2e.yml`

The workflow uses the runner's preinstalled Chrome channel and does not install Chrome separately.

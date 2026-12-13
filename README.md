# AsyncLab: Visual Async Playground

An interactive playground that shows what really happens when an app sends many API requests at once: **concurrency limits, retries with exponential backoff, timeouts, cancellation and request queues**.

> Status: work in progress. The live timeline and strategy controls work; more strategies are coming.

## Why

Most bugs in real frontends come from async behaviour: duplicate requests, retry storms, requests that never finish, or results arriving in the wrong order. AsyncLab makes that behaviour visible, so you can change the settings and watch the effect.

## How it works

```
Run ─▶ queue (createLimiter) ─▶ retry with backoff ─▶ withTimeout ─▶ fake API
          │                        │                      │
          └──────────── every step is recorded in a timeline store ─────────┘
                                     │
                       React reads it with useSyncExternalStore
```

- `src/sim/runScenario.ts` connects the pipeline and records each step.
- `src/sim/timelineStore.ts` keeps the run state as immutable snapshots.
- `src/hooks/useScenario.ts` subscribes React to the store and owns the `AbortController` behind **Cancel all**.
- `src/components/Timeline.tsx` draws the rows as SVG bars, with a live "now" line driven by `requestAnimationFrame`.

## What's inside the library

`src/lib` is a small, dependency-free TypeScript library. Every helper supports `AbortSignal`.

| Helper | What it does |
| --- | --- |
| `sleep(ms, signal?)` | A wait that can be cancelled. |
| `withTimeout(task, ms, signal?)` | Gives a task a time limit and aborts it when the limit is reached. |
| `retry(task, options)` | Retries failed work with exponential backoff and jitter (none, full or equal). |
| `computeBackoff(attempt, options)` | Works out the wait before each retry. |
| `createLimiter(n)` | A first-in, first-out queue that runs at most `n` tasks at once, with live state updates. |
| `createFakeApi(getConfig)` | A pretend server with adjustable latency, failure rate and "hang" rate. |

## Tech stack

React, TypeScript, Vite, Vitest and React Testing Library, with CI on GitHub Actions.

## Getting started

```bash
npm install
npm run dev        # start the app
npm test           # run the tests
npm run coverage   # tests with a coverage report
```

## Design decisions

- **Everything is cancellable.** Each helper accepts an `AbortSignal`, the same way `fetch` does, so cancelling a user action can stop all the work underneath it.
- **Deterministic tests.** Random numbers and timers are injected or faked, so every scenario can be tested exactly.
- **A timeout reports as a timeout.** When the time limit aborts a task, the task usually rejects with an `AbortError`; `withTimeout` turns that back into a `TimeoutError` so callers know what happened.

## Roadmap

- [x] Core async library with tests
- [x] Interactive timeline of every request and retry
- [x] Strategy controls: concurrency, retries, backoff, timeout, cancel
- [ ] Promise.all vs allSettled vs race vs any, side by side
- [ ] Request deduplication and circuit breaker
- [ ] Shareable scenarios through the URL

---

Built by Sourabh Mahajan with AI-assisted development (Claude); reviewed and tested by me.

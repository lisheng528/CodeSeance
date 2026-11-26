# Implementation Plan: CodeSeance (Haunted Code Reviewer & Debugging Assistant)

## Overview

The plan builds CodeSeance in layers. A Next.js App Router scaffold comes first, then the gothic shell and code editor. Next come the pure logic modules: the heuristic detectors, the AI response validator, the exorcism guard, and the narrator state machine. Each module gets its property tests close to its code. The Web Worker, AI request layer, cards, narrator, exorcism flow, and summon flow are wired into the page last. All code uses TypeScript, as specified in the design.

## Tasks

- [ ] 1. Set up project scaffold and shared foundations
  - [ ] 1.1 Scaffold the Next.js App Router project
    - Create the Next.js project with TypeScript in strict mode, the App Router, and Tailwind CSS
    - Add `app/`, `components/`, `lib/`, `hooks/`, `workers/`, and `tests/` directories as listed in the design's Project Layout
    - Add `npm` scripts for `dev`, `build`, `test` (Vitest with `--run`), and `test:e2e` (Playwright)
    - _Requirements: 1.1, 1.2_

  - [ ] 1.2 Configure the test toolchain
    - Install and configure Vitest as the test runner with a jsdom environment for component tests
    - Install fast-check for property-based tests and Testing Library for component tests
    - Install Playwright and add its config with a Chromium project
    - _Requirements: 1.2, 1.3, 1.4_

  - [ ] 1.3 Define shared types, limits, and plain-language messages
    - Write `lib/types.ts` with `Severity`, `SEVERITIES`, `Anomaly`, `AnalysisOutcome`, `Sample`, and `SessionState`
    - Write `lib/limits.ts` with the 50,000-character limit, the 2,000 ms heuristic budget, the 30,000 ms AI timeout, and the 256-character key limit
    - Write `lib/messages.ts` with every user-facing message string from the design's Error Handling table, with no stack traces, exception names, or error codes
    - _Requirements: 2.1, 4.2, 4.3, 5.1, 5.4, 9.3_

- [ ] 2. Build the gothic shell and layout
  - [ ] 2.1 Create the root layout and gothic palette
    - Write `app/layout.tsx` with the dark background class and `app/globals.css` with palette tokens: background `#0b0a10` and body text `#e8e2d0`
    - _Requirements: 1.2_

  - [ ] 2.2 Create the home page and app shell
    - Write `app/page.tsx` as a Server Component with the heading "Haunted Code Reviewer & Debugging Assistant"
    - Write `components/CodeSeanceApp.tsx` as a `'use client'` shell that mounts the editor, sample selector, key field, and summon button placeholders
    - _Requirements: 1.1, 1.3_

  - [ ] 2.3 Add the responsive two-column layout
    - Use a two-column grid at 768 px and wider, with the editor at `height: min(60vh, 520px)`
    - Stack the anomaly list under the editor in one column below 768 px, with `overflow-x: hidden` on the list and `overflow-wrap: anywhere` on text
    - _Requirements: 1.3, 1.4_

  - [ ]* 2.4 Write layout browser tests
    - Check that the editor, sample selector, key field, and Summon button are visible without page scrolling at 1280x720
    - Check that the anomaly list is below the editor with no horizontal scrolling at 767 px
    - Check the computed background luminance is 0.05 or lower and the body text contrast is at least 4.5:1
    - _Requirements: 1.2, 1.3, 1.4_

- [ ] 3. Build the code editor
  - [ ] 3.1 Implement shared text utilities
    - In `lib/editor/text.ts`, implement `normalizeEol`, `splitLines`, `joinLines`, `truncatePaste`, and `acceptTypedInsert`
    - `truncatePaste` keeps the first 50,000 characters, reports truncation, and never splits a surrogate pair
    - _Requirements: 2.1, 2.2, 2.3, 2.4_

  - [ ]* 3.2 Write property test for paste truncation
    - **Property 9: Paste keeps the first 50,000 characters**
    - **Validates: Requirements 2.1, 2.2**

  - [ ]* 3.3 Write property test for typed insertion limit
    - **Property 10: Typed insertion is rejected at the limit**
    - **Validates: Requirements 2.1, 2.3**

  - [ ]* 3.4 Write property test for gutter numbering
    - **Property 11: Gutter numbering matches line count**
    - **Validates: Requirements 2.4**

  - [ ] 3.5 Build the CodeEditor component
    - Write `components/CodeEditor.tsx` as a textarea with a line-number gutter, a character counter, paste handling that calls `truncatePaste`, and typed-insert rejection
    - Show the truncation and limit messages from `lib/messages.ts`
    - Keep edited content in session state for the rest of the session
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

  - [ ] 3.6 Add scroll-to-line and line highlight
    - Expose a scroll-to-line function that scrolls the editor to a line within 500 ms
    - Render a highlight overlay for a line range, cleared when a different line is activated or the editor closes
    - _Requirements: 6.5, 8.2_

  - [ ]* 3.7 Write component tests for the editor
    - Test paste truncation message, typed-limit message, line numbers, and content retention after edits
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 6.5_

- [ ] 4. Add cursed samples and session state
  - [ ] 4.1 Create the three Cursed Samples
    - In `lib/samples/cursed-samples.ts`, add three constant records: `sql-injection-python`, `react-memory-leak`, and `async-race-js`
    - Each sample uses LF line endings, is at most 2,000 characters, and contains only its target bug
    - _Requirements: 3.1_

  - [ ] 4.2 Build the SampleSelector component
    - Write `components/SampleSelector.tsx` listing exactly three samples and emitting the chosen sample id
    - _Requirements: 3.1_

  - [ ] 4.3 Implement the session reducer
    - In `lib/session/reducer.ts`, implement actions for editing, loading a sample, starting a run, receiving an outcome, setting messages, and recording exorcised ids
    - Loading a sample replaces the editor text within the same action, clears anomalies, exorcised ids, and highlight, and sets dirty to false
    - When the editor is dirty, the sample load action returns the state unchanged unless the confirmation flag is set
    - _Requirements: 3.2, 3.3, 3.4_

  - [ ]* 4.4 Write unit tests for sample loading
    - Test that a clean load replaces text and clears all cards, and that a declined confirmation on a dirty editor leaves text and cards unchanged
    - _Requirements: 3.2, 3.3, 3.4_

- [ ] 5. Implement the heuristic analyzer
  - [ ] 5.1 Implement the source view
    - In `lib/analyzer/source-view.ts`, implement `buildSourceView(text)` returning normalized LF text and a `lines` array where `lines[0]` is line 1
    - _Requirements: 4.8_

  - [ ] 5.2 Define detector types and narrative templates
    - In `lib/analyzer/heuristic/types.ts`, define `Finding` and `Detector` as specified in the design
    - In `lib/analyzer/heuristic/templates.ts`, add ghost names, horror narratives, technical explanations, and patch helpers keyed by `ghostKey`
    - _Requirements: 4.8_

  - [ ] 5.3 Implement the SQL injection detector
    - In `lib/analyzer/heuristic/sql-injection.ts`, detect SQL strings joined with user input by `+`, `%`, `.format()`, or an f-string, using a 6-line window and the taint check from the design
    - Build the parameterized patch, with the fallback when a safe rewrite is not possible
    - _Requirements: 4.4, 4.8_

  - [ ]* 5.4 Write property test for the SQL detector
    - **Property 14: SQL detector flags every composition form with user input**
    - **Validates: Requirements 4.4**

  - [ ] 5.5 Implement the React memory leak detector
    - In `lib/analyzer/heuristic/react-leak.ts`, scan `useEffect` callbacks with the bracket scanner
    - Flag `addEventListener`, `setInterval`, and `setTimeout` registrations that the returned cleanup does not remove or clear
    - Build the cleanup patch for each registration kind
    - _Requirements: 4.5, 4.8_

  - [ ]* 5.6 Write property test for the React detector
    - **Property 15: React detector flags exactly the uncleared registrations**
    - **Validates: Requirements 4.5**

  - [ ] 5.7 Implement the async race detector
    - In `lib/analyzer/heuristic/async-race.ts`, find function spans, shared candidates, writes after `await`, and readers in other functions
    - Skip pairs where either body contains a synchronization keyword from the approved list
    - Enforce the 200 span and 200 candidate limits
    - _Requirements: 4.6, 4.8_

  - [ ]* 5.8 Write property test for the async race detector
    - **Property 16: Async race detector flags exactly the unsynchronized reads**
    - **Validates: Requirements 4.6**

  - [ ] 5.9 Implement the heuristic run pipeline
    - In `lib/analyzer/heuristic/index.ts`, implement `runHeuristic(text)` to run the three detectors in fixed order, convert findings to `Anomaly` objects, compute `originalText` from the snapshot, and build stable ids
    - Sort by line, detector order, then id, and deduplicate by the design's keys
    - Return the "no spirits" and "no bugs" notice when the list is empty
    - _Requirements: 4.7, 4.8, 6.1, 6.6_

  - [ ]* 5.10 Write property test for heuristic determinism
    - **Property 5: Heuristic analyzer is deterministic**
    - **Validates: Requirements 4.8, 6.1**

  - [ ]* 5.11 Write property test for anomaly field consistency
    - **Property 6: Anomaly fields are non-empty and consistent with the source**
    - **Validates: Requirements 4.8, 6.2, 6.3**

  - [ ]* 5.12 Write property test for heuristic output ordering
    - **Property 4: Output ordering by line** (heuristic pipeline part)
    - **Validates: Requirements 6.1**

  - [ ]* 5.13 Write example tests for the Cursed Samples
    - Check that each sample produces at least one finding from its target detector and zero findings from the other two detectors
    - _Requirements: 3.1, 4.4, 4.5, 4.6_

  - [ ]* 5.14 Write latency benchmark test
    - Run `runHeuristic` on a generated 50,000-character input and assert the run finishes within 2,000 ms
    - _Requirements: 4.2_

- [ ] 6. Build the heuristic Web Worker and watchdog
  - [ ] 6.1 Create the heuristic worker
    - In `workers/heuristic.worker.ts`, receive `{ runId, text }`, call `runHeuristic`, and reply with `{ runId, outcome }` or `{ runId, error: true }`
    - _Requirements: 4.2, 9.2_

  - [ ] 6.2 Create the worker client with the 2-second watchdog
    - In `lib/analyzer/run-heuristic.ts`, create the worker with `new Worker(new URL(...), import.meta.url)`
    - Start a 2,000 ms timer on post, terminate the worker on timeout, and reject with the plain-language timeout message
    - Ignore replies whose `runId` is not current
    - Fall back to a main-thread call with a late-result timeout check when Workers are unavailable
    - _Requirements: 4.2, 9.2, 9.3_

  - [ ]* 6.3 Write unit tests for the watchdog
    - With a mocked Worker, test a timeout, a stale `runId` reply, and a worker error reply
    - _Requirements: 4.2, 9.2_

- [ ] 7. Checkpoint - Ensure all tests pass, ask the user if questions arise.
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 8. Build the AI analyzer
  - [ ] 8.1 Implement provider request builders and prompt
    - In `lib/analyzer/ai/prompt.ts`, build the numbered-source prompt that asks for a JSON object with an `anomalies` array
    - In `lib/analyzer/ai/providers.ts`, build the OpenAI and Anthropic requests and extract response text, using the endpoints and headers in the design's table
    - Keep model names as constants in this file
    - _Requirements: 5.2_

  - [ ] 8.2 Implement AI response validation
    - In `lib/analyzer/ai/validate.ts`, implement `validateAiResponse(raw, snapshot)` with unwrap, root shape check, per-item schema check, `originalText` derivation from the snapshot, deduplication, sorting, and notices
    - _Requirements: 5.5_

  - [ ]* 8.3 Write property test for validation partitioning
    - **Property 7: AI validation partitions items**
    - **Validates: Requirements 5.5**

  - [ ]* 8.4 Write property test for response parsing round trip
    - **Property 8: AI response parsing round trip**
    - **Validates: Requirements 5.5**

  - [ ]* 8.5 Write property test for AI output ordering
    - **Property 4: Output ordering by line** (AI validator part)
    - **Validates: Requirements 5.5**

  - [ ] 8.6 Implement the AI request lifecycle
    - In `lib/analyzer/run-ai.ts`, send the request with an `AbortController` that aborts after 30,000 ms, and clear the timer once the body is read
    - Map 401 and 403 to the invalid-key message, timeouts to the timeout message, and other failures to the unreachable message
    - Never include the API key in messages, logs, or thrown text
    - _Requirements: 5.2, 5.3, 5.4, 5.6, 9.3_

  - [ ]* 8.7 Write unit tests for the AI request lifecycle
    - With a mocked `fetch`, test the 30-second timeout, the 401 mapping, the network error message, that the request goes only to the provider host, and that the key is absent from the URL and error text
    - _Requirements: 5.3, 5.4, 5.6_

- [ ] 9. Build Ghostly Anomaly cards
  - [ ] 9.1 Create the SeverityBadge component
    - In `components/SeverityBadge.tsx`, render exactly one of "Poltergeist", "Banshee", or "Eldritch" with colors from a severity-keyed map: `#8a8594`, `#d4a017`, and `#e11d48` on `#fff`
    - _Requirements: 6.3, 6.4_

  - [ ] 9.2 Create the AnomalyCard component
    - In `components/AnomalyCard.tsx`, show the line number, Ghost_Name, severity badge, Horror_Narrative, Technical_Explanation, and Fixed_Patch
    - Add the Exorcise_Button, disabled when the card is exorcised, and the Listen_Button, shown only when speech is supported
    - _Requirements: 6.2, 7.1, 7.2, 8.4_

  - [ ] 9.3 Create the AnomalyList component
    - In `components/AnomalyList.tsx`, render cards in the order given, and show the "no bugs were detected" message when the list is empty
    - _Requirements: 6.1, 6.6_

  - [ ]* 9.4 Write component tests for cards
    - Test that every field is non-empty, the badge text is one of the three literals, the three badge colors are pairwise distinct, and the Exorcise_Button is disabled when exorcised
    - _Requirements: 6.2, 6.3, 6.4, 8.4_

- [ ] 10. Build the Spirit Narrator
  - [ ] 10.1 Implement speech setting clamps
    - In `lib/narrator/clamp.ts`, implement `clampPitch` and `clampRate` with NaN defaults and the required ranges
    - _Requirements: 7.3, 7.4_

  - [ ]* 10.2 Write property test for clamped speech settings
    - **Property 12: Speech settings are always clamped**
    - **Validates: Requirements 7.3, 7.4**

  - [ ] 10.3 Implement the SpiritNarrator state machine
    - In `lib/narrator/spirit-narrator.ts`, implement `listen`, `stop`, and `activeId` over a `SpeechPort`
    - Stop speech when the same card is activated again. Otherwise cancel, then speak with clamped values
    - Clear `activeId` on end only when the end belongs to the current utterance
    - _Requirements: 7.3, 7.4, 7.5, 7.6_

  - [ ]* 10.4 Write property test for the narrator toggle model
    - **Property 13: Narrator toggle model**
    - **Validates: Requirements 7.5, 7.6**

  - [ ] 10.5 Create the speech support hook
    - In `hooks/useSpiritNarrator.ts`, detect `window.speechSynthesis` after mount and expose a `SpiritNarrator` backed by the real speech port
    - _Requirements: 7.1, 7.2_

  - [ ]* 10.6 Write unit test for the unsupported browser path
    - Test that `listen` returns `'unsupported'` when speech is absent, and that Listen_Buttons are not rendered
    - _Requirements: 7.2_

- [ ] 11. Implement exorcism
  - [ ] 11.1 Implement applyExorcism
    - In `lib/editor/exorcism.ts`, implement the pure function with the already-exorcised check, range check, exact line-match guard, replacement, and highlight range, as described in the design
    - _Requirements: 8.1, 8.2, 8.5_

  - [ ]* 11.2 Write property test for exorcism replacement
    - **Property 1: Exorcism replaces exactly the guarded lines**
    - **Validates: Requirements 8.1, 8.2**

  - [ ]* 11.3 Write property test for exorcism idempotence
    - **Property 2: Exorcism is idempotent per anomaly**
    - **Validates: Requirements 8.4, 8.1**

  - [ ]* 11.4 Write property test for the line-match guard
    - **Property 3: Line-match guard refuses any edit inside the range**
    - **Validates: Requirements 8.5, 8.1**

  - [ ] 11.5 Create the ExorcismCelebration component
    - In `components/ExorcismCelebration.tsx`, play a 2-second animation, or render the static "The spirit has been exorcised." message when `prefers-reduced-motion: reduce` matches
    - _Requirements: 8.3, 8.6_

  - [ ]* 11.6 Write component test for reduced motion
    - Mock `matchMedia` and test that the animation element is absent and the static message is present
    - _Requirements: 8.6_

  - [ ] 11.7 Implement the exorcism flow
    - In `lib/session/exorcise.ts`, take the session state and an anomaly, call `applyExorcism`, and return the next state with new text, dirty flag set, highlight, exorcised id added, and success message
    - On refusal, return the unchanged text and the code-changed error message
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

- [ ] 12. Build the summon flow and error handling
  - [ ] 12.1 Create the ApiKeyField component
    - In `components/ApiKeyField.tsx`, render a password input with `autocomplete="off"` and `maxLength=256`, a Provider select with OpenAI and Anthropic, and the "Continue with Heuristic Analyzer" control shown after a rejected key
    - _Requirements: 5.1, 5.3, 5.6_

  - [ ] 12.2 Create the SummonButton, LoadingIndicator, and StatusMessage components
    - Write `components/SummonButton.tsx` with the label "Summon Spirits (Analyze Code)", disabled while running
    - Write `components/LoadingIndicator.tsx` and `components/StatusMessage.tsx`, where errors use `role="alert"` and info uses `role="status"`
    - _Requirements: 4.9, 9.3_

  - [ ] 12.3 Implement the summon orchestration hook
    - In `hooks/useAnalysis.ts`, reject empty or whitespace-only text with the empty-editor message, reject text over 50,000 characters with the limit message, and route to the heuristic worker or the AI analyzer based on whether the key has a non-whitespace character
    - Track a run sequence number and discard late results from superseded runs
    - Show the continue-with-heuristic control after a rejected key, and recover to the enabled state after any failure
    - Keep editor content unchanged on any failure
    - _Requirements: 4.1, 4.3, 4.9, 5.2, 5.3, 9.1, 9.2_

  - [ ]* 12.4 Write component tests for the summon flow
    - Test the empty-editor message, the over-limit message, the disabled button during a run, the key field attributes, that the key is absent from `localStorage`, `sessionStorage`, cookies, and the URL after analysis, and that messages contain no stack or exception text
    - _Requirements: 4.3, 4.9, 5.1, 5.6, 9.1, 9.3_

- [ ] 13. Wire the application together
  - [ ] 13.1 Wire the main app state and controls
    - In `components/CodeSeanceApp.tsx`, connect the reducer, editor, sample selector, key field, summon hook, and anomaly list
    - Keep all session state in memory only. Do not write to `localStorage`, `sessionStorage`, cookies, or the URL
    - _Requirements: 3.2, 3.3, 3.4, 4.1, 5.2, 5.6, 6.1_

  - [ ] 13.2 Wire narration and the exorcism flow
    - Connect the narrator hook to each card's Listen_Button
    - Connect each Exorcise_Button to the exorcism flow, a 3,000 ms highlight timer that resets on a second exorcism, the 2,000 ms celebration, and the exorcised state
    - _Requirements: 7.1, 7.3, 7.5, 8.1, 8.2, 8.3, 8.4_

  - [ ]* 13.3 Write browser tests for the full experience
    - Check that Listen_Buttons are hidden when `speechSynthesis` is stubbed as absent
    - Check that the celebration is replaced by the static message under reduced motion
    - Run one sample end to end: summon, see cards, exorcise, and check the editor text
    - _Requirements: 7.2, 8.3, 8.6, 3.2, 8.1_

- [ ] 14. Final checkpoint - Ensure all tests pass, ask the user if questions arise.
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional test tasks and can be skipped for a faster MVP. The implementation tasks are required.
- Each property test references its correctness property number from `design.md`, and each task references the requirement clauses it covers.
- Checkpoints ensure incremental validation.
- Property tests use fast-check with at least 100 runs per property. Unit and component tests cover fixed examples and edge cases.
- The AI analyzer makes direct browser calls to the chosen provider. The API key is held only in React state for the session.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "2.1"] },
    { "id": 2, "tasks": ["2.2", "3.1", "4.1", "5.1", "8.1", "9.1", "10.1", "11.5", "12.1", "12.2"] },
    { "id": 3, "tasks": ["2.3", "3.2", "3.3", "3.4", "3.5", "4.2", "4.3", "5.2", "8.2", "9.2", "10.2", "10.3", "11.1", "11.6"] },
    { "id": 4, "tasks": ["2.4", "3.6", "4.4", "5.3", "5.5", "5.7", "8.3", "8.4", "8.5", "8.6", "9.3", "10.4", "10.5", "11.2", "11.3", "11.4", "11.7"] },
    { "id": 5, "tasks": ["3.7", "5.4", "5.6", "5.8", "5.9", "8.7", "9.4", "10.6"] },
    { "id": 6, "tasks": ["5.10", "5.11", "5.12", "5.13", "5.14", "6.1"] },
    { "id": 7, "tasks": ["6.2"] },
    { "id": 8, "tasks": ["6.3", "12.3"] },
    { "id": 9, "tasks": ["12.4", "13.1"] },
    { "id": 10, "tasks": ["13.2"] },
    { "id": 11, "tasks": ["13.3"] }
  ]
}
```

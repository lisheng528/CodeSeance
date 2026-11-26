# Design Document: Haunted Code Reviewer & Debugging Assistant (CodeSeance)

## Overview

CodeSeance is a single-page, client-rendered reviewer built with Next.js (App Router), TypeScript, and Tailwind CSS. A developer pastes code (or loads one of three Cursed_Samples), summons spirits, and receives Ghostly_Anomaly cards. Each card carries a line number, ghost name, severity, horror narrative, technical explanation, and fixed patch. Cards can be narrated through `window.speechSynthesis` and exorcised, which applies the patch to the editor after a line-match guard.

Design goals, in priority order:

1. **Correct edits.** An exorcism must never change lines the developer edited after analysis.
2. **No server custody of secrets.** The optional API key lives in React memory and goes only to the chosen Provider. The app has no API routes, so the key cannot reach the server by construction.
3. **Deterministic default path.** The Heuristic_Analyzer is a pure function of the source text, so it can be tested with property-based tests.
4. **Responsive UI during analysis.** The heuristic engine runs in a Web Worker so the loading indicator and the Summon_Button state update while analysis runs.

Settings fixed by the approved requirements:

| Setting | Value | Requirement |
|---|---|---|
| Editor character limit | 50,000 characters | 2.1, 2.2, 2.3, 4.3 |
| Heuristic time budget | 2 seconds from activation to results | 4.2 |
| AI request timeout | 30 seconds | 5.4 |
| Speech pitch | 0.4 to 0.6 inclusive | 7.3 |
| Speech rate | 0.7 to 0.85 inclusive | 7.4 |
| API key storage | React memory only, cleared when the Session ends | 5.6 |
| API key field length | up to 256 characters | 5.1 |

## Architecture

### Stack

| Concern | Choice | Rationale |
|---|---|---|
| Framework | Next.js App Router, React 18+ | Required by the project. Server Components render the static shell, and interactive islands are Client Components. |
| Language | TypeScript (strict mode) | Narrow types for Anomaly and Sample make the validation boundary explicit. |
| Styling | Tailwind CSS with CSS variables for the gothic palette | Utility classes keep the layout responsive. Theme tokens keep contrast values in one place. |
| Unit and property tests | Vitest for the runner, fast-check for property-based tests | fast-check generates inputs and shrinks failures. Vitest runs TypeScript with no extra build step. |
| Component tests | Testing Library with jsdom | Verifies rendering rules, such as badge text and disabled buttons. |
| Browser checks | Playwright | Verifies the 1280x720 no-scroll layout, the 768 px breakpoint, reduced motion, and speech button visibility with a stubbed `speechSynthesis`. |

### Runtime Topology

```mermaid
flowchart LR
  User([Developer]) --> Page[Home page - Client shell]
  Page --> Editor[CodeEditor]
  Page --> Samples[SampleSelector]
  Page --> KeyField[ApiKeyField and Provider select]
  Page --> Summon[SummonButton]
  Summon -->|API key empty| Worker[Heuristic Web Worker]
  Summon -->|API key has a non-whitespace character| AI[AI Analyzer in browser]
  AI -->|HTTPS, key in header| Provider[(OpenAI or Anthropic)]
  Worker --> Normalize[Result normalizer]
  AI --> Normalize
  Normalize --> Cards[AnomalyList of AnomalyCard]
  Cards --> Narrator[SpiritNarrator]
  Cards --> Exorcise[applyExorcism]
  Exorcise --> Editor
```

The only network destination is the selected Provider. The app has no `app/api` routes and no database.

### Rendering Model

- `app/layout.tsx` (Server Component): sets the `<html>` shell, fonts, the dark background class, and metadata.
- `app/page.tsx` (Server Component): renders the heading "Haunted Code Reviewer & Debugging Assistant" and mounts `<CodeSeanceApp />`.
- `components/CodeSeanceApp.tsx` (`'use client'`): owns all session state (editor text, sample dirty flag, API key, provider, analysis status, anomalies, exorcised set, highlight range, messages). No state is written to `localStorage`, `sessionStorage`, cookies, or the URL.
- Leaf components are presentational and receive props. Only `CodeSeanceApp` and the hooks it uses touch browser APIs.

### Key Decisions

| # | Decision | Alternatives considered | Rationale |
|---|---|---|---|
| D1 | AI calls go directly from the browser to the Provider. No proxy route. | Server route that forwards the key | A proxy would put the key on the server, which requirement 5.6 forbids. Browser calls keep the key within the stated destinations. Anthropic browser calls require the `anthropic-dangerous-direct-browser-access` header. OpenAI accepts browser calls with a Bearer token. Both header requirements should be checked against current provider docs during implementation. |
| D2 | Heuristic analysis runs in a Web Worker. | Run on the main thread | A synchronous scan of 50,000 characters blocks the UI. Rendering the loading indicator (4.9) needs the main thread free. |
| D3 | Heuristic watchdog at 2,000 ms. If the worker has not replied, it is terminated and a plain-language message is shown. | No watchdog, trust the budget | Requirement 4.2 is a hard limit. The watchdog turns a slow run into a visible message instead of an indefinite spinner. |
| D4 | Each Anomaly stores `originalText`, a copy of the lines it covers at analysis time. | Compare against the live editor only by line number | Line numbers drift after edits. Comparing text makes the line-match guard (8.5) reliable. |
| D5 | The `originalText` is computed by the client from the analyzed source snapshot, never from AI output. | Trust the model's copy of the text | The model may paraphrase or mis-copy text. The client's copy is the only reliable reference. |
| D6 | Exorcism is refused when the Anomaly is already marked exorcised, in addition to the line-match guard. | Guard only by text comparison | The text guard alone is not idempotent. If a patch makes a shifted window equal the original text, a second application could change the file again. The exorcised flag closes that gap. See Correctness Property 2. |
| D7 | The editor normalizes CRLF to LF on paste and on edit. | Preserve mixed line endings | Line splitting and `originalText` comparison become unambiguous. Stored line text never includes `\r`. |
| D8 | "Unsaved edits" means the editor text differs from the last loaded Cursed_Sample or from the last text the app applied through an exorcism or sample load. The dirty flag is set on any user edit. | Require an explicit Save action | The requirements do not define a Save action. The dirty flag gives the confirmation in 3.4 a clear meaning. This is an assumption; see Open Questions. |
| D9 | No detector enforces a 50,000-character cap itself. The UI enforces the cap before analysis (4.3). | Silent truncation in the analyzer | Requirement 4.3 asks for a message and no analysis, not truncation. |

## Components and Interfaces

### Project Layout (target)

```
app/
  layout.tsx
  page.tsx
  globals.css
components/
  CodeSeanceApp.tsx          client shell and session state
  CodeEditor.tsx             textarea, gutter, highlight overlay
  SampleSelector.tsx
  ApiKeyField.tsx            key input, provider select, continue-with-heuristic control
  SummonButton.tsx
  LoadingIndicator.tsx
  StatusMessage.tsx          plain-language messages (info, warning, error)
  AnomalyList.tsx
  AnomalyCard.tsx
  SeverityBadge.tsx
  ExorcismCelebration.tsx
lib/
  limits.ts                  constants and clamp helpers
  types.ts                   Severity, Anomaly, Sample, AnalysisOutcome
  samples/cursed-samples.ts  three Sample records
  editor/text.ts             splitLines, joinLines, normalizeEol, truncatePaste, acceptTypedInsert
  editor/exorcism.ts         applyExorcism (pure)
  analyzer/source-view.ts    builds SourceView from text
  analyzer/heuristic/index.ts        runs detectors, dedupes, sorts, builds Anomalies
  analyzer/heuristic/sql-injection.ts
  analyzer/heuristic/react-leak.ts
  analyzer/heuristic/async-race.ts
  analyzer/heuristic/templates.ts    ghost names, narratives, explanations, patch builders
  analyzer/ai/prompt.ts
  analyzer/ai/providers.ts           OpenAI and Anthropic request builders and response extractors
  analyzer/ai/validate.ts            AI response validation (pure)
  analyzer/run-ai.ts                 fetch, abort timer, error mapping
  analyzer/run-heuristic.ts          worker client, watchdog
  workers/heuristic.worker.ts
  narrator/spirit-narrator.ts        state machine over a speech port
  narrator/clamp.ts
hooks/
  useSpiritNarrator.ts
  useAnalysis.ts
tests/
  unit/…  property/…  component/…  e2e/…
```

### Component Responsibilities

| Component | Responsibility | Requirements |
|---|---|---|
| `CodeSeanceApp` | Holds session state. Coordinates summon, sample loading, confirmation, exorcism, and messages. | 3.2–3.4, 4.1, 5.2, 8.1–8.4 |
| `CodeEditor` | Textarea with line-number gutter (1..N), char counter, paste truncation, typed-insert rejection, and a scroll-to-line plus highlight overlay. | 2.1–2.5, 6.5, 8.2 |
| `SampleSelector` | Lists exactly three samples. Emits the chosen sample id. | 3.1 |
| `ApiKeyField` | Password-type input (max 256), Provider select (OpenAI, Anthropic), and the "Continue with Heuristic Analyzer" control shown after a rejected key. | 5.1, 5.3 |
| `SummonButton` | Label "Summon Spirits (Analyze Code)". Disabled while analysis runs. | 4.9 |
| `AnomalyList` / `AnomalyCard` | Renders cards in the order given by the analyzer. Shows all six fields, `SeverityBadge`, Listen_Button (only if speech is supported), and Exorcise_Button. | 6.1–6.4, 7.1, 7.2, 8.4 |
| `ExorcismCelebration` | Two-second animation, or a static message when reduced motion is on. | 8.3, 8.6 |
| `StatusMessage` | Displays one message with a role of `status` or `alert`. | 2.2, 2.3, 4.3, 4.7, 5.3–5.5, 6.6, 8.5, 9.1–9.3 |

### Analyzer Interface

```ts
// lib/types.ts
export type Severity = 'Poltergeist' | 'Banshee' | 'Eldritch';
export const SEVERITIES: readonly Severity[] = ['Poltergeist', 'Banshee', 'Eldritch'];

export type AnomalySource = 'heuristic' | 'ai';

export interface Anomaly {
  id: string;                 // stable within a Session, see Data Models
  source: AnomalySource;
  detector: 'sql-injection' | 'react-leak' | 'async-race' | 'ai';
  line: number;               // 1-based, first affected line
  lineEnd: number;            // 1-based, inclusive, lineEnd >= line
  ghostName: string;          // non-empty after trim
  severity: Severity;
  horrorNarrative: string;    // non-empty after trim
  technicalExplanation: string;
  fixedPatch: string;         // replacement text for lines [line, lineEnd], LF-separated
  originalText: string;       // lines [line, lineEnd] joined with LF, copied at analysis time
  exorcised: boolean;
}

export interface AnalysisOutcome {
  anomalies: Anomaly[];       // sorted by line ascending, then by id
  discardedCount: number;     // AI only; 0 for heuristic
  allDiscarded: boolean;      // true when the AI response could not be read at all
  notice?: string;            // plain-language message to show, if any
}
```

```ts
// lib/analyzer/source-view.ts
export interface SourceView {
  text: string;               // normalized, LF only
  lines: readonly string[];   // lines[0] is line 1
}
export function buildSourceView(text: string): SourceView;
```

```ts
// lib/analyzer/heuristic/types.ts
export interface Finding {
  detector: 'sql-injection' | 'react-leak' | 'async-race';
  line: number;
  lineEnd: number;
  ghostKey: string;           // key into templates, e.g. 'weeping-query'
  severity: Severity;
  context: Record<string, string>;  // identifiers captured by the detector, used by templates
}

export interface Detector {
  id: Finding['detector'];
  detect(view: SourceView): Finding[];   // pure, no I/O, no Date, no Math.random
}
```

### Session Flow (Summon)

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Rejected: editor empty or whitespace (9.1)
  Idle --> Rejected: text over 50,000 (4.3)
  Idle --> Analyzing: summon, key empty -> heuristic
  Idle --> Analyzing: summon, key present -> AI
  Analyzing --> Results: outcome received
  Analyzing --> Failed: worker error, 2s watchdog (4.2, 9.2)
  Analyzing --> AIError: 30s timeout, invalid key, network error (5.3, 5.4)
  AIError --> Analyzing: user chooses Continue with Heuristic
  Results --> Analyzing: summon again
  Failed --> Analyzing: summon again
  Rejected --> Idle
  AIError --> Idle
```

Only one analysis may run at a time. Starting a new one while another is running is blocked by the disabled Summon_Button, so the stale-response case cannot arise from the button. A response from a run that was superseded by a sample load is still discarded, because each run carries a sequence number and the app compares it on arrival.

### Exorcism Flow

1. User activates Exorcise_Button on card `a`.
2. If `a.exorcised` is true, do nothing (the button is also disabled).
3. Call `applyExorcism(editorText, a)`.
4. On `{ ok: false, reason }`, show the error message "The code has changed since the spirit was summoned. Summon again to see fresh spirits." and leave editor text unchanged.
5. On `{ ok: true, text, highlight }`:
   - Set editor text to `text` and mark the editor dirty (D8).
   - Set the highlight range to `highlight` for 3,000 ms (8.2), then clear it. A timer handle is kept so a second exorcism resets the timer instead of stacking them.
   - Mark `a.exorcised = true` in state (8.4).
   - Show `ExorcismCelebration` for 2,000 ms, or a static "The spirit has been exorcised" message under reduced motion (8.3, 8.6).
   - Show the message "The spirit has been exorcised." (8.3).

Other anomalies keep their `originalText`. If an edit changes one of their lines, their exorcism will later fail the guard, which is the intended behavior.

### Spirit Narrator

```ts
// lib/narrator/clamp.ts
export const PITCH_MIN = 0.4, PITCH_MAX = 0.6, PITCH_DEFAULT = 0.5;
export const RATE_MIN = 0.7, RATE_MAX = 0.85, RATE_DEFAULT = 0.78;
export function clampPitch(value: number): number;  // NaN -> PITCH_DEFAULT, else clamp to [0.4, 0.6]
export function clampRate(value: number): number;   // NaN -> RATE_DEFAULT, else clamp to [0.7, 0.85]

// lib/narrator/spirit-narrator.ts
export interface SpeechPort {
  readonly supported: boolean;
  speak(text: string, opts: { pitch: number; rate: number; onEnd: () => void }): object; // returns a token
  cancel(): void;
}

export type ListenResult = 'started' | 'stopped' | 'unsupported';

export class SpiritNarrator {
  constructor(port: SpeechPort);
  listen(anomalyId: string, narrative: string): ListenResult;
  stop(): void;
  readonly activeId: string | null;
}
```

`listen` behavior:

- If `activeId === anomalyId`: cancel, set `activeId = null`, return `'stopped'` (7.6).
- Otherwise: cancel any current speech, set `activeId = anomalyId`, speak with `clampPitch(0.5)` and `clampRate(0.78)`, return `'started'` (7.3–7.5).
- `onEnd` clears `activeId` only if the token matches the current utterance, so a late `end` event from a cancelled utterance cannot clear a newer one.
- If `port.supported` is false, return `'unsupported'`. The UI hides Listen_Buttons in this case (7.2), so this path is defensive only.

### Speech Support Detection

`typeof window !== 'undefined' && 'speechSynthesis' in window`, evaluated after mount in a `useEffect`. Server rendering always renders the cards without Listen_Buttons and the narrative visible as text, so hydration does not mismatch.

## Data Models

### Anomaly

Fields are listed in the Analyzer Interface above. Invariants:

- `1 <= line <= lineEnd <= lineCount` of the analyzed snapshot.
- `originalText === snapshotLines.slice(line - 1, lineEnd).join('\n')`.
- `ghostName`, `horrorNarrative`, `technicalExplanation`, `fixedPatch` are non-empty after `trim()`.
- `severity` is one of the three literals.
- `id` is `${source}:${detector}:${line}:${lineEnd}:${ghostName}` for heuristic items. For AI items, `id` is `ai:${index}`, where `index` is the position in the validated, sorted list. This keeps ids stable for one analysis.

### Sample

```ts
export interface Sample {
  id: 'sql-injection-python' | 'react-memory-leak' | 'async-race-js';
  title: string;              // shown in the selector
  language: 'python' | 'typescript' | 'javascript';
  code: string;               // LF only, at most 2,000 characters
}
```

The three samples are constants. Each sample is designed so the matching heuristic detector produces at least one finding. Tests assert that.

### Editor and Session State

```ts
export interface SessionState {
  editorText: string;         // always <= 50,000, always LF
  dirty: boolean;             // D8
  highlight: { start: number; end: number } | null;
  apiKey: string;             // memory only, max 256 characters, never persisted
  provider: 'openai' | 'anthropic';
  analysis: { status: 'idle' | 'running' | 'done' | 'error'; runId: number };
  outcome: AnalysisOutcome | null;
  message: { kind: 'info' | 'warning' | 'error'; text: string } | null;
  exorcisedIds: ReadonlySet<string>;
}
```

`apiKey` is a field in React state. Nothing else holds a copy, and no serializer touches it.

## Low-Level Design

### Shared Text Utilities (`lib/editor/text.ts`)

- `normalizeEol(s)`: replaces `\r\n` and lone `\r` with `\n`.
- `splitLines(s)`: `normalizeEol(s).split('\n')`. An empty string yields `['']`, so the line count is always at least 1.
- `joinLines(lines)`: `lines.join('\n')`.
- `truncatePaste(current, pasted, limit = 50000)`: builds `current + pasted` as `combined`, normalizes EOL, and returns the first `limit` characters with `truncated = combined.length > limit`. Keeps existing content and never splits a surrogate pair. If the cut lands between a high and low surrogate, it drops the high surrogate.
- `acceptTypedInsert(before, after, limit = 50000)`: returns `after` if `after.length <= limit`. Otherwise returns `before` and sets a `limitReached` flag. The UI shows the message from 2.3.
- Gutter rendering: one number per element of `splitLines(text)`, from 1 to N.

### Heuristic: SQL Injection in Python (`sql-injection.ts`)

**Target:** a Python string that contains SQL and has user-controlled data joined into it.

**Signature:**
```ts
export const sqlInjection: Detector;  // id 'sql-injection'
```

**Algorithm:**

1. Find SQL-bearing lines: a line matches `SQL_KEYWORD = /\b(SELECT|INSERT|UPDATE|DELETE|WHERE|FROM|VALUES|SET)\b/i`. Keep the line only if it also contains a quote character (`'`, `"`, `'''`, `"""`) or is inside a multi-line string. Track multi-line strings by counting triple quotes across lines.
2. For each SQL-bearing line `i`, build a window of up to 6 lines starting at `i`. Stop early when a line that closes a call is found. A simple proxy is a line that starts with `)` after balancing parentheses.
3. In the window, detect a **composition pattern**. Any of the following counts:
   - `CONCAT_PLUS`: a string literal followed by `\s*\+` or `\+\s*` and an identifier or call. Regex: `/(['"])[^'"\n]*\1\s*\+\s*[A-Za-z_][\w.]*/` or the reverse order.
   - `CONCAT_PERCENT`: a string literal with a `%` format operator, then `%` and a name or tuple. Regex: `/(['"])[^'"\n]*%s[^'"\n]*\1\s*%\s*[\w(]/`. Require a `%s`, `%d`, or `%(name)s` directive so modulo arithmetic does not match.
   - `FORMAT_CALL`: `/(['"])[^'"\n]*\{[^'"\n]*\}[^'"\n]*\1\s*\.format\s*\(/`.
   - `FSTRING`: `/\bf(['"])[^'"\n]*\{[^'"\n]*\}[^'"\n]*\1/`.
4. Taint check: among the identifiers that appear in the composition (the right operand, the `.format(` argument list, or the `{...}` expressions in an f-string), at least one must match `USER_INPUT = /\b(user|input|request|req|param|params|form|arg|args|query|body|username|password|email|name|id)\w*\b|\brequest\.|\bsys\.argv\b|\binput\s*\(/i`. The list is deliberately broad. It favors finding a real injection, and the narrative tells the developer to verify.
5. Emit a `Finding` with `line = i` (the SQL-bearing line), `lineEnd = i + k` where `k` is the index of the last window line that participated in the pattern, `ghostKey = 'weeping-query'`, `severity = 'Eldritch'`, and `context = { variable: <first tainted identifier>, pattern: <CONCAT_PLUS | CONCAT_PERCENT | FORMAT_CALL | FSTRING> }`.
6. Deduplicate: skip a finding whose `line` is already covered by an earlier finding from this detector.

**Complexity:** O(n) with a bounded window of 6 lines. Each regex is linear, with no nested unbounded quantifiers.

**Fixed patch builder:** rewrites the statement to a parameterized call. The builder removes the composition, replaces each interpolated segment with the placeholder `?` (for sqlite3 and generic DB-API) or `%s` (for psycopg style, chosen when the pattern uses `%s`), and moves the tainted identifiers into a tuple passed as the second argument to `execute`. Example output:
```python
cursor.execute("SELECT * FROM users WHERE name = %s", (username,))
```
The builder works from the captured context. When the captured code is too complex to rewrite safely (for example, a `.format` call with computed keys), it returns a comment-free fallback that keeps the original line and adds the parameterized form on the next line. The fallback still satisfies the non-empty patch requirement.

### Heuristic: React Memory Leak (`react-leak.ts`)

**Target:** `useEffect` callbacks that register a listener or timer and do not clean it up in the returned cleanup function.

**Signature:**
```ts
export const reactLeak: Detector;  // id 'react-leak'
```

**Algorithm:**

1. Locate each `useEffect(` token at offset `o` (a token match that is not preceded by an identifier character). Bound the search to 200 effect blocks per analysis.
2. Find the effect body span with a bracket scanner starting at the `(` after `useEffect`. The scanner tracks depth for `()`, `{}`, `[]`, skips `'`, `"`, and template literal content, and skips `//` and `/* */` comments. It stops at the matching `)`. Unbalanced input stops at end of text, and the effect is ignored.
3. Within the span, find the callback body. The first `{` after the first top-level `=>` or `function` keyword opens the callback body. Find the callback's matching `}`. Expression-bodied arrows are scanned as the entire span.
4. Collect registrations in the callback body (not nested functions, by depth 1 relative to the callback body):
   - `addEventListener\s*\(\s*(['"`][^'"`]+['"`]|[\w.]+)\s*,\s*([\w.]+)` gives event text `E` and handler `H`. Severity Banshee. Kind `listener`.
   - `(?:(const|let|var)\s+(\w+)\s*=\s*)?setInterval\s*\(` gives variable `V` or none. Severity Eldritch. Kind `interval`.
   - `(?:(const|let|var)\s+(\w+)\s*=\s*)?setTimeout\s*\(` gives variable `V` or none. Severity Poltergeist. Kind `timeout`.
5. Locate the cleanup. A `return` statement at callback depth 1 whose expression is an arrow or function. Its body is the cleanup span. If the cleanup is a bare identifier (for example `return cleanup;`), resolve it to a `const cleanup = () => {...}` declaration in the same callback body. If it cannot be resolved, treat the cleanup text as empty.
6. Cleared check per registration:
   - Listener cleared iff the cleanup span matches `removeEventListener\s*\(\s*E\s*,\s*H\b`, with `E` compared after removing quotes and whitespace.
   - Interval or timeout with variable `V` cleared iff the cleanup span contains `clearInterval(V)` or `clearTimeout(V)` (matching the timer kind).
   - Unassigned timer cleared iff the cleanup span contains any `clearInterval(` or `clearTimeout(` call. This is a conservative match; the narrative notes that the timer id was not kept.
7. Emit a Finding for each uncleared registration: `line` = the line of the registration token, `lineEnd = line`, `ghostKey` = `'lingering-listener'`, `'undying-interval'`, or `'forgotten-timeout'`, `severity` from step 4, and `context = { kind, target: E or V or 'timer', handler: H or '' }`.
8. Deduplicate by `(line, ghostKey)`.

**Edge rules:** a registration inside a nested function within the effect is ignored, because it is not necessarily run during the effect. A `setTimeout` whose callback is the only work and that is awaited through a Promise wrapper is still flagged. This is a deliberate false-positive trade-off for an analyzer meant to warn, and the explanation says the developer should confirm.

**Fixed patch builder:**
- Listener: adds a cleanup that removes the same listener, for example `return () => window.removeEventListener('resize', onResize);`.
- Interval: `const id = setInterval(...)` plus `return () => clearInterval(id);`.
- Timeout: same as interval with `clearTimeout`.
- Patch covers lines `[line, lineEnd]` of the registration only, and an inserted cleanup line before the effect's closing `});` is described in the explanation. The patch is a complete replacement for the registration line. The cleanup insertion is handled by the same replacement when the registration and the cleanup are on the same line, and otherwise the patch contains the registration line followed by a `// cleanup:` line that the developer moves. This limits the exorcism to the guarded line range, which the requirement 8.1 says must be the only change.

### Heuristic: Async Race Condition in JavaScript (`async-race.ts`)

**Target:** a shared variable written after an `await` in one async function and read by another function or callback that does not synchronize.

**Signature:**
```ts
export const asyncRace: Detector;  // id 'async-race'
```

**Algorithm:**

1. **Function spans.** Find function-like starts:
   - `\basync\s+function\s*\*?\s*(\w*)\s*\(` (async function declaration or expression).
   - `\b(?:const|let|var)\s+(\w+)\s*=\s*async\b` (async arrow assigned to a name).
   - `^\s*(?:static\s+)?async\s+(\w+)\s*\(` (async class method).
   - `\b(?:const|let|var)\s+(\w+)\s*=\s*(?:\([^)]*\)|\w+)\s*=>` (arrow, used as a callback candidate).
   - `\bfunction\s*\w*\s*\(` (plain function).
   For each start, find the body `{...}` with the same brace scanner as the React detector. Expression-bodied arrows are treated as spans with no assignments. Record `isAsync`, `name`, `bodyStart`, `bodyEnd`.
2. **Shared candidates.** A name `X` is a shared candidate if either:
   - it is declared with `let` or `var` at brace depth 0 (module scope), or
   - it appears as `this.X` on the left side of an assignment inside any method, and as `this.X` in a different method.
3. **Writes after await.** For each async span `A`, let `a0` be the offset of the first `await` keyword in `A`'s body (`\bawait\b`). For each assignment `X\s*=(?!=)` in `A`'s body (where `X` is a shared candidate, and the match is not preceded by `const`, `let`, `var`, `.` unless it is `this.`) at offset greater than `a0`, record a write `W = { name: X, line, spanA }`.
4. **Readers.** For each other function span `B` (different span id, async or not, including callbacks defined inline), check for reads of `X` in `B`'s body. A read is `\bX\b` not followed by `\s*=(?!=)`, and for `this.X`, `this\.X\b` not followed by `\s*=(?!=)`.
5. **Synchronization check.** Skip `(W, B)` if `A`'s body or `B`'s body matches `/\b(lock|unlock|mutex|Mutex|acquire|release|semaphore|Semaphore|synchronized|withLock|runExclusive)\b/`. Otherwise emit a finding.
6. **Finding.** `line = W.line`, `lineEnd = W.line`. `ghostKey = 'twin-who-arrived-late'` when `B` is an async function, or `'echo-in-the-callback'` when `B` is a non-async callback. Severity: `Eldritch` for async readers, `Banshee` for callbacks. `context = { variable: X, writer: A.name, reader: B.name or 'anonymous callback' }`.
7. Deduplicate by `(line, variable)`.

**Limits:** 200 spans and 200 candidate names per analysis. Above either limit, the detector stops and returns what it found, with no error.

**Fixed patch builder:** the write line is replaced with a local variable assignment that the reader receives through a return value or argument. For example:
```js
const result = await fetchTotal();   // was: total = await fetchTotal();
```
When the write is a plain module-level assignment, the builder returns the same line with the assignment rewritten to a `const` local and adds `// TODO: pass result to readers` as the last line. The patch then keeps the code compilable and still points at the race. Exorcism stays inside `[line, lineEnd]`, so the reader code is not changed automatically.

### Heuristic Run Pipeline (`lib/analyzer/heuristic/index.ts`)

```ts
export function runHeuristic(text: string): AnalysisOutcome;
```

1. `view = buildSourceView(text)`.
2. Run `sqlInjection`, `reactLeak`, `asyncRace` in that fixed order.
3. Convert each `Finding` to an `Anomaly`:
   - `ghostName`, `horrorNarrative`, and `technicalExplanation` come from `templates.ts`, using `context` values. Templates are plain string functions, so the output is deterministic.
   - `fixedPatch` comes from the detector's patch builder.
   - `originalText = view.lines.slice(line - 1, lineEnd).join('\n')`.
   - `id = 'heuristic:' + detector + ':' + line + ':' + lineEnd + ':' + ghostKey`.
   - `exorcised = false`.
4. Sort by `(line asc, detectorOrder asc, id asc)`. Use a stable comparator with no locale dependence.
5. Return `{ anomalies, discardedCount: 0, allDiscarded: false, notice }`. `notice` is "No spirits were found in this code." when the list is empty (4.7) and "No bugs were detected." when the list is empty for the Summon flow (6.6). The UI chooses one message per flow, and the notice is the same text in both cases so the developer sees one message.

**Determinism rules:** no `Date`, no `Math.random`, no `Intl`, no iteration over unordered `Set`/`Map` keys to produce output (sets are used only for membership). Same input text always produces the same outcome object.

**Budget (4.2):** target 2 s for 50,000 characters on a mid-range laptop. The three detectors are linear or near-linear with capped window sizes. Their caps (200 spans, 200 effects, 6-line window) bound the worst case. The watchdog in D3 covers regressions.

### Heuristic Worker Client (`lib/analyzer/run-heuristic.ts`)

- Creates a Worker from `workers/heuristic.worker.ts` with `new Worker(new URL(..., import.meta.url))`.
- Posts `{ runId, text }`. The worker replies `{ runId, outcome }` or `{ runId, error: true }`.
- Starts a 2,000 ms timer on post. If no reply arrives in time, it terminates the worker and rejects with a timeout. The UI shows "The spirits took too long to answer. Try a shorter snippet." and the Summon_Button becomes enabled again (9.2 style recovery).
- Replies whose `runId` does not match the current run are ignored.
- Worker creation failure (browser without Worker support) falls back to calling `runHeuristic` on the main thread with the same 2,000 ms check after the call. This path cannot interrupt a running call, so it reports a late result only as a timeout message. It is a degraded path and is documented as such.

### AI Analyzer

#### Request Construction (`providers.ts`)

| Provider | Endpoint | Headers | Body shape | Text extraction |
|---|---|---|---|---|
| OpenAI | `https://api.openai.com/v1/chat/completions` | `Authorization: Bearer <key>`, `Content-Type: application/json` | `{ model, messages: [system, user], response_format: { type: 'json_object' } }` | `choices[0].message.content` |
| Anthropic | `https://api.anthropic.com/v1/messages` | `x-api-key: <key>`, `anthropic-version: 2023-06-01`, `anthropic-dangerous-direct-browser-access: true`, `Content-Type: application/json` | `{ model, max_tokens, system, messages: [user] }` | `content[0].text` (first text block) |

Model names are constants in `providers.ts` and are chosen at implementation time from current provider docs. The prompt asks for a JSON object with an `anomalies` array. The prompt includes the numbered source (line numbers prefixed), so the model returns line numbers that match the editor.

#### Request Lifecycle (`run-ai.ts`)

- `AbortController` with `setTimeout(abort, 30000)`. Clear the timer when the response body is read.
- Response status mapping:
  - 401 or 403: key rejected. Show "The provider did not accept this API key. Check the key and try again, or continue with the Heuristic Analyzer." Keep `apiKey` unchanged, and show the continue control (5.3).
  - Abort from the timer: "The request timed out after 30 seconds. No spirits were summoned from it." No anomalies (5.4).
  - Other non-2xx, or a network error: "The provider could not be reached. Check your connection and try again." No status codes or exception names (9.3).
- Successful status: pass the extracted text to `validateAiResponse`.

#### Response Validation (`validate.ts`)

```ts
export function validateAiResponse(
  raw: string,
  snapshot: SourceView,
): AnalysisOutcome;
```

Pipeline:

1. **Unwrap.** Trim. If the text is wrapped in a Markdown code fence (` ```json ... ``` `), remove the fence. Then `JSON.parse` inside a try block. A parse failure sets `allDiscarded = true` with no anomalies.
2. **Root shape.** Accept an array, or an object whose `anomalies` property is an array. Any other shape sets `allDiscarded = true`.
3. **Per item.** Each element is checked against the schema below. Each failure increments `discardedCount` by 1. Conforming items are kept unchanged.

   | Field | Rule |
   |---|---|
   | `line` | integer, `1 <= line <= snapshot.lines.length` |
   | `lineEnd` | integer, `line <= lineEnd <= snapshot.lines.length` |
   | `ghostName` | string, 1 to 80 characters after trim |
   | `severity` | one of `Poltergeist`, `Banshee`, `Eldritch` (exact match) |
   | `horrorNarrative` | string, 1 to 1,200 characters after trim |
   | `technicalExplanation` | string, 1 to 800 characters after trim |
   | `fixedPatch` | string, 1 to 4,000 characters after trim |

   Extra properties are ignored. Any `originalText` property is ignored (D5).
4. **Build Anomaly.** For each conforming item, set `originalText = snapshot.lines.slice(line - 1, lineEnd).join('\n')`, `source = 'ai'`, `detector = 'ai'`, `exorcised = false`, and `id = 'ai:' + index` after sorting.
5. **Deduplicate.** Keep the first item for each `(line, lineEnd, ghostName)` key. Duplicates count toward `discardedCount`.
6. **Sort.** `(line asc, lineEnd asc, ghostName asc)` with a locale-free comparison.
7. **Notice.** If `discardedCount > 0` and some items are kept, the notice is "N spirit reports were discarded because they did not match the expected format." If every item was discarded, `allDiscarded = true` and the notice is "All spirit reports were discarded because the response could not be read." (5.5).

The `validateAiResponse` function does not depend on the network, the DOM, or time, so it can be tested with generated input.

### Patch and Line-Matching Logic (`lib/editor/exorcism.ts`)

```ts
export type ExorcismResult =
  | { ok: true; text: string; highlight: { start: number; end: number } }
  | { ok: false; reason: 'already-exorcised' | 'out-of-range' | 'code-changed' };

export function applyExorcism(source: string, anomaly: Anomaly): ExorcismResult;
```

Algorithm:

1. If `anomaly.exorcised`, return `{ ok: false, reason: 'already-exorcised' }`.
2. `lines = splitLines(source)` (LF-normalized, per D7).
3. If `anomaly.line < 1`, `anomaly.lineEnd > lines.length`, or `anomaly.lineEnd < anomaly.line`, return `out-of-range`.
4. `current = lines.slice(line - 1, lineEnd).join('\n')`. If `current !== anomaly.originalText`, return `code-changed`. Comparison is exact. No trimming, no case folding, because the requirement says any difference refuses the Exorcism.
5. `patchLines = anomaly.fixedPatch.split('\n')`.
6. `text = [...lines.slice(0, line - 1), ...patchLines, ...lines.slice(lineEnd)].join('\n')`.
7. `highlight = { start: line, end: line + patchLines.length - 1 }`.
8. Return `{ ok: true, text, highlight }`.

Lines outside `[line, lineEnd]` are copied by slice, so they are unchanged by construction (8.1). The highlight covers exactly the replaced lines (8.2).

Worked example:

```
source lines:  1: import sqlite3   2: q = "SELECT * FROM t WHERE n='" + name + "'"   3: print(q)
anomaly: line 2, lineEnd 2, originalText = "q = \"SELECT ...\" + name + \"'\""
user edits line 3 only -> guard passes, line 2 replaced, line 3 kept
user edits line 2     -> guard fails with code-changed, editor unchanged
```

### Cursed Samples (`lib/samples/cursed-samples.ts`)

Three constant records. Each sample includes one clear instance of its target bug and no other target bugs, so the tests can assert exactly one detector fires per sample. Sample contents are authored as part of implementation and are not reproduced here.

| Sample id | Expected detector | Expected ghost |
|---|---|---|
| `sql-injection-python` | sql-injection | weeping-query |
| `react-memory-leak` | react-leak | lingering-listener |
| `async-race-js` | async-race | twin-who-arrived-late |

### Speech Output Constants

Speech settings are the constants in `lib/narrator/clamp.ts`. Both clamp functions are applied at the point of `speak`, not only at configuration time, so a later change to a default cannot push values outside the required ranges.

### UI Rules That Need Tests

- Summon with empty or whitespace-only text: no analysis, message "The Code_Editor is empty. Paste code or choose a Cursed Sample to summon spirits." (9.1).
- Text over 50,000 characters at Summon: no analysis, message about the 50,000-character limit (4.3). Under normal editing this cannot happen, but a programmatic state change can reach it.
- Sample selection with dirty editor: `window.confirm`-style prompt is replaced by an in-page confirmation control so the prompt is accessible and testable. Declining keeps text, anomalies, and exorcised state (3.4).
- Sample selection with clean editor: replace text, clear all anomalies, clear exorcised set, clear highlight, and set dirty to false (3.2, 3.3).
- Badge text is one of the three literals. Badge classes are chosen from a map keyed by severity (6.3, 6.4).
- Badge colors: Poltergeist uses a muted grey (`#8a8594`), Banshee a mid amber (`#d4a017`), Eldritch a high-contrast crimson with white text (`#e11d48` on `#fff`). The three are pairwise distinguishable by hue and lightness.
- Palette: page background `#0b0a10` (relative luminance about 0.004, under the 0.05 limit in 1.2). Body text `#e8e2d0` (contrast well above 4.5:1 against the background).
- Layout: on viewports of 768 px and wider, the editor and the anomaly list sit in a two-column grid. The editor uses `height: min(60vh, 520px)` so the Summon controls remain visible on 1280x720 (1.3). Below 768 px, the anomaly list stacks under the editor in one column with `overflow-x: hidden` on the list container and `overflow-wrap: anywhere` on text (1.4).

## Correctness Properties

A property is a characteristic or behavior that should hold true across all valid executions of a system, essentially a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.

The prework analysis covered 49 acceptance criteria. The PROPERTY-classified criteria were consolidated as follows:

- 4.8 and 6.2 both require non-empty card fields, so they are merged into Property 6.
- 2.1 is covered by Properties 9 and 10, which enforce the limit on paste and on typing.
- 6.1 ordering is Property 4. Line bounds and `originalText` consistency are Property 6.
- 5.5 yields two properties: partitioning (Property 7) and the parsing round trip (Property 8).
- 7.5 and 7.6 are one model-based property (Property 13).
- 4.4, 4.5, and 4.6 are detector properties (Properties 14 to 16).
- 9.1 whitespace rejection and 9.3 message hygiene are checked with generator-driven example tests, described in the Testing Strategy, because they describe UI behavior rather than analyzer output.

### Property 1: Exorcism replaces exactly the guarded lines

*For any* source text and any anomaly whose `originalText` equals the source lines `[line, lineEnd]`, applying the exorcism should succeed, the resulting text should equal the source lines before `line`, then the lines of `fixedPatch`, then the source lines after `lineEnd`, and the highlight should span exactly the inserted lines.

**Validates: Requirements 8.1, 8.2**

### Property 2: Exorcism is idempotent per anomaly

*For any* source text and any anomaly with `exorcised = false`, if the first exorcism succeeds producing text `t1`, then applying the same anomaly with `exorcised = true` to `t1` should be refused with reason `already-exorcised` and return `t1` unchanged. The second application must never modify the text.

**Validates: Requirements 8.4, 8.1**

### Property 3: Line-match guard refuses any edit inside the range

*For any* source text, any valid in-range anomaly, and any mutation that changes the text of at least one line in `[line, lineEnd]`, applying the exorcism should be refused with reason `code-changed`, and the returned text should equal the input source. Mutations that only touch lines outside the range should still succeed.

**Validates: Requirements 8.5, 8.1**

### Property 4: Output ordering by line

*For any* source text, the anomaly list produced by the heuristic run pipeline should be sorted by `line` ascending, and for any AI response passed to the validator, the kept anomalies should be sorted by `line` ascending with no two entries sharing the key `(line, lineEnd, ghostName)`.

**Validates: Requirements 6.1, 5.5**

### Property 5: Heuristic analyzer is deterministic

*For any* source text, running the heuristic analyzer twice on the same text should produce deeply equal outcomes, including equal anomaly `id` values.

**Validates: Requirements 4.8, 6.1**

### Property 6: Anomaly fields are non-empty and consistent with the source

*For any* source text, every anomaly from the heuristic analyzer should satisfy: `1 <= line <= lineEnd <= lineCount`; `ghostName`, `horrorNarrative`, `technicalExplanation`, and `fixedPatch` are non-empty after trimming; `severity` is one of the three literals; and `originalText` equals the source lines `[line, lineEnd]` joined with LF.

**Validates: Requirements 4.8, 6.2, 6.3**

### Property 7: AI validation partitions items

*For any* array of candidate items and any source snapshot, the number of kept items plus `discardedCount` should equal the number of input items, every kept item should be equal to its input item apart from the derived `originalText`, `source`, and `id` fields, and when the input is not an array or an object with an `anomalies` array, the outcome should have `allDiscarded = true` and no anomalies.

**Validates: Requirements 5.5**

### Property 8: AI response parsing round trip

*For any* list of valid Anomaly-shaped items, serializing the list to JSON, wrapping it in the response envelope (bare array, object with `anomalies`, or fenced JSON), and passing it through the validator should return the same items with no discards.

**Validates: Requirements 5.5**

### Property 9: Paste keeps the first 50,000 characters

*For any* current editor text of at most 50,000 characters and any pasted text, the editor content after the paste should have length at most 50,000, should equal the prefix of length `min(50000, combined length)` of the combined text, and the truncation flag should be set exactly when the combined length exceeds 50,000.

**Validates: Requirements 2.1, 2.2**

### Property 10: Typed insertion is rejected at the limit

*For any* editor text and any typed insertion, if the resulting content would exceed 50,000 characters, the insertion should be rejected and the content should be unchanged. Otherwise the content should equal the typed result.

**Validates: Requirements 2.1, 2.3**

### Property 11: Gutter numbering matches line count

*For any* editor text, the gutter should show exactly `splitLines(text).length` numbers, and the k-th number should equal `k` for every k from 1 to that count.

**Validates: Requirements 2.4**

### Property 12: Speech settings are always clamped

*For any* numeric input, including NaN and infinities, `clampPitch` should return a value in `[0.4, 0.6]` and `clampRate` should return a value in `[0.7, 0.85]`. The values passed to speech synthesis should always come from these functions.

**Validates: Requirements 7.3, 7.4**

### Property 13: Narrator toggle model

*For any* sequence of `listen(id)` calls over a small set of ids, the narrator's active id after each call should equal the id that would be active under this model: if the id equals the current active id, the active id becomes null and no speech starts; otherwise the previous speech is cancelled and the new id becomes active. Each start should call cancel before speak.

**Validates: Requirements 7.5, 7.6**

### Property 14: SQL detector flags every composition form with user input

*For any* generated Python statement that passes a SQL string containing a SQL keyword and a quote character, and that joins a user-controlled identifier into that string by `+`, `%` with a format directive, `.format()`, or an f-string, the SQL detector should return at least one finding whose `line` is the line of the SQL string. Statements with only constant operands should produce no finding.

**Validates: Requirements 4.4**

### Property 15: React detector flags exactly the uncleared registrations

*For any* generated `useEffect` callback that registers a listener or timer, the React detector should report a finding for that registration if and only if the returned cleanup does not remove the same listener (matching event and handler) or clear the same timer (matching variable, or any clear call for an unassigned timer).

**Validates: Requirements 4.5**

### Property 16: Async race detector flags exactly the unsynchronized reads

*For any* generated pair of functions where one async function assigns a shared variable after an `await` and another function or callback reads that variable, the async race detector should report a finding if and only if neither function body contains a synchronization keyword from the approved list.

**Validates: Requirements 4.6**

## Error Handling

| Condition | Source | Behavior | Message (plain language) |
|---|---|---|---|
| Empty or whitespace-only editor on Summon | UI | No analysis, editor unchanged | "The Code_Editor is empty. Paste code or choose a Cursed Sample to summon spirits." |
| Editor over 50,000 characters | UI | No analysis | "This code is longer than the 50,000-character limit. Shorten it to summon spirits." |
| Paste over limit | Editor | Keep first 50,000 characters | "The pasted text was truncated to the 50,000-character limit." |
| Typed character over limit | Editor | Reject character | "The 50,000-character limit has been reached." |
| Heuristic throws | Worker | Keep editor, re-enable Summon | "The spirits could not finish the analysis. Your code is unchanged. Try again." |
| Heuristic exceeds 2 s | Watchdog | Terminate worker, re-enable Summon | "The spirits took too long to answer. Try a shorter snippet." |
| Provider rejects key (401/403) | AI | Keep key, show continue control | "The provider did not accept this API key. Check the key and try again, or continue with the Heuristic Analyzer." |
| Provider timeout (30 s) | AI | Abort, no anomalies | "The request timed out after 30 seconds. No spirits were summoned from it." |
| Network or other provider failure | AI | No anomalies, re-enable Summon | "The provider could not be reached. Check your connection and try again." |
| Some AI items malformed | Validator | Keep conforming items | "N spirit reports were discarded because they did not match the expected format." |
| AI response unreadable | Validator | No anomalies | "All spirit reports were discarded because the response could not be read." |
| Exorcism guard fails (code changed) | Exorcism | Editor unchanged | "The code has changed since the spirit was summoned. Summon again to see fresh spirits." |
| Exorcism on an already exorcised card | Exorcism | Button disabled, no action | (none; the control is disabled) |
| Browser without speech synthesis | Narrator | Hide Listen_Buttons, show narrative text | (none; narrative shown as text) |
| Reduced motion enabled | Celebration | Static message | "The spirit has been exorcised." |

Rules for every message:

- No stack traces, exception class names, or error codes reach the UI. Internal errors are logged to the console in development only, and the log line never includes the API key. The key is excluded from any object passed to logging.
- Messages use `role="alert"` for errors and `role="status"` for info.
- The API key is never included in error text, even when the provider echoes it back.

## Testing Strategy

### Approach

Two complementary layers, as the approved requirements call for:

- **Property-based tests (fast-check):** cover the pure logic layer. These are the heuristic detectors, the run pipeline, the AI response validator, the exorcism function, the text utilities, the clamp functions, and the narrator state machine. Each property runs at least 100 iterations, configured with `fc.assert(..., { numRuns: 100 })` or higher.
- **Example and component tests:** cover fixed UI behavior, such as the three samples, message text, badge text, disabled states, and the confirmation flow for samples.
- **Browser tests (Playwright):** cover layout at 1280x720 and 768 px, reduced-motion behavior, and that Listen_Buttons are hidden when `speechSynthesis` is absent.
- **Latency checks:** a benchmark test runs `runHeuristic` on a 50,000-character generated input and asserts the time is under 2,000 ms on the CI runner. The threshold is a guard against regressions, and the watchdog in D3 covers the live app.

PBT is appropriate here because the core logic is pure and has universal rules (guard behavior, ordering, determinism, range clamping). The following are not PBT targets and use the example, snapshot, or browser tests listed above: the three samples, Tailwind layout, the speech API integration, the provider HTTP call, and the celebration animation.

### Generators

- `arbSource`: strings built from a mix of Python, React, and JavaScript fragments, plus random ASCII, whitespace, CR and LF, and occasional multi-byte characters. Bounded at 2,000 characters for most properties and 50,000 for the length and latency properties.
- `arbSqlSource`, `arbReactSource`, `arbRaceSource`: templates with randomized identifiers, line counts, and filler lines, so detectors receive realistic positives.
- `arbAnomaly(snapshot)`: picks `line` and `lineEnd` within the snapshot, sets `originalText` from the snapshot, and generates non-empty strings for other fields.
- `arbAiItem` and `arbAiResponse`: valid items, invalid items (wrong types, out-of-range lines, bad severity, empty strings), and wrapping variants (raw JSON, fenced JSON, object with `anomalies`, non-JSON text, non-array JSON).
- `arbTypedText`, `arbPaste`: strings of length 0 to 60,000, to exercise the limit.

### Property Tests

Each test is tagged in its title and in a comment with the format **Feature: codeseance-haunted-reviewer, Property N: title**. Each correctness property below maps to exactly one fast-check test.

### Unit and Example Tests

- The three samples each produce at least one finding from their target detector and zero findings from the other two detectors.
- The Summon button is disabled during analysis and re-enabled afterward (4.9).
- The "no spirits" and "no bugs" notices render for empty outcomes.
- The API key field has `type="password"`, `autocomplete="off"`, and `maxLength=256`. The key is absent from `localStorage`, `sessionStorage`, `document.cookie`, and the URL after analysis (5.6).
- Narrator: `listen` with speech unsupported returns `'unsupported'`, and the component does not render Listen_Buttons (7.2).
- Celebration: under `prefers-reduced-motion: reduce`, the animation element is absent and the static message is present (8.6).

### Browser Tests

- At 1280x720, the editor, sample selector, key field, and Summon button are inside the viewport with no vertical scroll on the page (1.3).
- At 767 px width, the anomaly list is below the editor and no element scrolls horizontally (1.4).
- Contrast of body text on the page background is at least 4.5:1, and the background luminance is at most 0.05 (1.2). Checked with computed styles.

### Property-Based Test Configuration

- Library: fast-check, with Vitest as the runner.
- Minimum 100 runs per property (default `numRuns: 100`).
- A failing property must report the shrunk counterexample. Counterexamples are added to example tests as regression cases.
- Properties that call the detectors use `numRuns: 100` on sources up to 2,000 characters, and one additional example-based run on a 50,000-character source.

## Open Questions and Assumptions

1. **Unsaved edits (3.4).** The requirements do not define a Save action. This design treats the editor as dirty after any user edit that is not followed by a sample load or an applied exorcism (D8). Confirm this before implementation.
2. **Provider browser access.** The design assumes both providers accept browser-origin requests with the headers in D1. Verify current provider documentation before implementing the AI_Analyzer.
3. **Heuristic watchdog trade-off (D3).** A 2-second watchdog can show a timeout on slow devices even when analysis would finish a little later. The alternative is an unbounded wait, which would violate 4.2. Confirm the 2-second hard stop.
4. **Heuristic precision.** The SQL and React detectors favor recall. They may flag some safe code, and the explanations tell the developer to verify. Confirm that this trade-off is acceptable for a reviewer.
5. **Model choice for AI.** Model names are left to implementation so they can match current provider offerings.

## Requirements Coverage Summary

| Requirement | Design location |
|---|---|
| 1 Shell and layout | Rendering Model, UI Rules, Browser Tests |
| 2 Editor | Shared Text Utilities, CodeEditor, Testing Strategy properties 9 and 10 |
| 3 Samples | Cursed Samples, Session Flow, UI Rules |
| 4 Heuristic analysis | Heuristic sections, Heuristic Run Pipeline, Worker Client, Properties 5, 14, 15, 16 |
| 5 AI analysis | AI Analyzer, Response Validation, Error Handling |
| 6 Cards | Components, Data Models, Badge rules, Properties 4 and 6 |
| 7 Narration | Spirit Narrator, Properties 12 and 13 |
| 8 Exorcism | Exorcism Flow, Patch and Line-Matching Logic, Properties 1 to 3 |
| 9 Errors | Error Handling |

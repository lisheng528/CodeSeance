# CodeSeance — Haunted Code Reviewer & Debugging Assistant

> Built for **Kiroween 2026** (Category: **Frankenstein**) using **Kiro IDE**'s Spec-Driven Development and Agent Hooks.

## Overview
**CodeSeance** is a Frankenstein-style developer tool that stitches together **static code analysis**, **gothic horror storytelling**, and **interactive voice narration**. Instead of showing dry compiler warnings, it summons bugs as personified "ghostly anomalies" with spooky lore, spoken narration via the Web Speech API, and one-click exorcism patches.

## Key Features
- **Cursed Grimoire Samples**: One-click test snippets demonstrating SQL Injection (Python), Memory Leaks (React `useEffect`), and Async Race Conditions (JavaScript).
- **Spectral Bug Summoning**: Scans source code and classifies vulnerabilities into *Eldritch*, *Banshee*, or *Poltergeist* anomalies.
- **Haunted Voice Narration**: Uses browser-native `window.speechSynthesis` with lowered pitch and eerie pacing to narrate each bug aloud.
- **One-Click Exorcism**: Applies clean code fixes directly inside the editor and banishes the detected spirit.

## How Kiro Was Used (`.kiro` Directory)
This repository preserves the `.kiro` directory to showcase our Kiro workflow:
1. **Spec-Driven Development (`.kiro/specs/`)**: Generated structured `requirements.md`, `design.md`, and `tasks.md` specifications before implementation to define anomaly severity tiers, UI states, and exorcism behavior.
2. **Agent Hooks (`.kiro/hooks/spooky-audit.json`)**: Configured an automatic file-save hook watching `src/**/*.{ts,tsx,js,jsx}` to audit modified files for runtime errors and security flaws in a Halloween diagnostic style.

## Run Locally
```bash
npm install
npm run dev
```
Open `http://localhost:3000` in your browser.

## License
MIT License — see [LICENSE](./LICENSE) for details.

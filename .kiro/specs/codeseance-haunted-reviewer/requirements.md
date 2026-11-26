# Requirements Document

## Introduction

CodeSeance is a dark, gothic-themed web application called "Haunted Code Reviewer & Debugging Assistant." A developer pastes source code, or picks one of three built-in cursed snippets, and then summons spirits to analyze it. Each bug found appears as a "Ghostly Anomaly" card with a line number, a ghost name, a severity rank, a horror-style story, a technical explanation, and a fixed code patch. A ghost can narrate its story aloud through the browser's speech synthesis, and the developer can exorcise a bug to apply its fix to the editor.

The analyzer works out of the box with a built-in heuristic engine and needs no API key. An optional OpenAI or Anthropic API key lets the user run analysis through a language model instead.

The project uses Next.js with the App Router, TypeScript, and Tailwind CSS.

## Glossary

- **CodeSeance**: The overall web application.
- **Code_Editor**: The text area where the user pastes or edits source code, and where patches are applied.
- **Cursed_Sample**: One of the three built-in example snippets: a Python SQL injection, a React memory leak, and a JavaScript async race condition.
- **Analyzer**: The component that examines the code and produces a list of anomalies. It has two modes: the Heuristic_Analyzer and the AI_Analyzer.
- **Heuristic_Analyzer**: The built-in, rule-based analyzer that runs locally in the browser with no network call and no API key.
- **AI_Analyzer**: The analyzer mode that sends the code to a user-supplied OpenAI or Anthropic API key and parses the response.
- **Summon_Button**: The button labeled "Summon Spirits (Analyze Code)" that starts analysis.
- **Ghostly_Anomaly**: A card that presents one detected bug. It contains the line number, ghost name, severity badge, horror narrative, technical explanation, and fixed code patch.
- **Ghost_Name**: The character name given to a Ghostly_Anomaly, for example "The Weeping Query."
- **Severity_Rank**: One of three levels: Poltergeist (low), Banshee (medium), or Eldritch (high).
- **Horror_Narrative**: A short spooky story, written in plain text, that describes the bug in gothic language.
- **Technical_Explanation**: A plain statement of what the bug is, why it is a problem, and how it manifests.
- **Fixed_Patch**: The corrected code for the affected lines of a Ghostly_Anomaly.
- **Spirit_Narrator**: The feature that reads a Horror_Narrative aloud using window.speechSynthesis.
- **Exorcism**: The action performed by the Exorcise_Button. It highlights the buggy line, applies the Fixed_Patch to the Code_Editor, and shows a celebration.
- **Exorcise_Button**: The button labeled "Exorcise Bug" on each Ghostly_Anomaly card.
- **Listen_Button**: The button labeled "Listen to Spirit" on each Ghostly_Anomaly card.
- **API_Key_Field**: The optional input where the user enters an OpenAI or Anthropic API key.
- **Provider**: The language model service selected for the AI_Analyzer, either OpenAI or Anthropic.
- **Session**: The period from page load until the browser tab is closed or reloaded.

## Requirements

### Requirement 1: Gothic Application Shell

**User Story:** As a developer, I want a dark gothic interface for the reviewer, so that reviewing code feels atmospheric and fun.

#### Acceptance Criteria

1. WHEN the home route is loaded, THE CodeSeance SHALL display the page title "Haunted Code Reviewer & Debugging Assistant" as the page heading.
2. THE CodeSeance SHALL render every page with a background whose relative luminance is 0.05 or lower and with body text whose contrast ratio against that background is at least 4.5:1.
3. WHEN the home page loads, THE CodeSeance SHALL display the Code_Editor, the Cursed_Sample selector, the API_Key_Field, and the Summon_Button fully visible without vertical scrolling on a desktop viewport of 1280 pixels wide by 720 pixels high.
4. WHEN the viewport width is less than 768 pixels, THE CodeSeance SHALL position the Ghostly_Anomaly list below the Code_Editor in a single column with no horizontal scrolling.

### Requirement 2: Pasting Source Code

**User Story:** As a developer, I want to paste my own source code into the editor, so that I can review code from my own projects.

#### Acceptance Criteria

1. THE Code_Editor SHALL accept pasted or typed text with a total content length of 0 to 50,000 characters, inclusive.
2. WHEN the user pastes text containing more than 50,000 characters, THE CodeSeance SHALL keep the first 50,000 characters, discard the remainder, and display a message indicating that the input was truncated.
3. IF the user types a character that would make the Code_Editor content exceed 50,000 characters, THEN THE Code_Editor SHALL not insert that character and SHALL display a message indicating that the character limit was reached.
4. THE Code_Editor SHALL display a line number beside each line of content, starting at 1 for the first line and increasing by 1 for each subsequent line.
5. WHEN the user edits the Code_Editor content, THE CodeSeance SHALL retain the edited content, including all insertions and deletions, for the remainder of the Session.

### Requirement 3: Built-in Cursed Samples

**User Story:** As a developer, I want to load ready-made buggy snippets, so that I can try the reviewer without preparing my own code.

#### Acceptance Criteria

1. THE CodeSeance SHALL provide exactly three Cursed_Samples in the Cursed_Sample selector: a Python SQL injection sample, a React memory leak sample, and a JavaScript async race condition sample.
2. WHEN the user selects a Cursed_Sample from the Cursed_Sample selector, THE CodeSeance SHALL replace the entire content of the Code_Editor with that sample's code within 1000 milliseconds.
3. WHEN the content of the Code_Editor is replaced by a Cursed_Sample, THE CodeSeance SHALL remove all Ghostly_Anomaly cards that are displayed at that time, so that zero Ghostly_Anomaly cards remain.
4. IF the Code_Editor contains edits that have not been saved and the user selects a Cursed_Sample, THEN THE CodeSeance SHALL display a confirmation prompt before replacing any content, and IF the user declines the prompt, THEN THE CodeSeance SHALL keep the current Code_Editor content and all displayed Ghostly_Anomaly cards unchanged.

### Requirement 4: Summoning Analysis With the Heuristic Analyzer

**User Story:** As a developer, I want analysis to work immediately without an API key, so that I can use the reviewer with no setup.

#### Acceptance Criteria

1. WHILE the API_Key_Field is empty, WHEN the user activates the Summon_Button, THE Analyzer SHALL use the Heuristic_Analyzer to analyze the submitted code.
2. WHEN the user activates the Summon_Button, THE Heuristic_Analyzer SHALL complete analysis of submitted code of up to 50,000 characters within 2 seconds, measured from activation until results are displayed.
3. IF the submitted code exceeds 50,000 characters, THEN THE CodeSeance SHALL display a message indicating the input exceeds the 50,000-character limit and SHALL not start analysis.
4. THE Heuristic_Analyzer SHALL detect SQL injection in Python code where a user input value is combined into a string passed to a SQL query by the + operator, the % operator, the str.format() method, or an f-string.
5. THE Heuristic_Analyzer SHALL detect React memory leaks where a useEffect hook calls addEventListener, setInterval, or setTimeout and the hook does not return a cleanup function that removes that listener or clears that timer.
6. THE Heuristic_Analyzer SHALL detect async race conditions in JavaScript where a shared variable is assigned after an await expression in one async function and is read in a different async function or callback that does not use a lock, mutex, or other synchronization.
7. WHEN the Heuristic_Analyzer finds no matching patterns, THE CodeSeance SHALL display a message indicating that no spirits were found.
8. THE Heuristic_Analyzer SHALL produce, for each detected bug, a 1-based line number of the matched code, a Ghost_Name, a Severity_Rank, a Horror_Narrative, a Technical_Explanation, and a Fixed_Patch.
9. WHILE the Analyzer is running, THE CodeSeance SHALL keep the Summon_Button disabled and display a loading indicator, and SHALL re-enable the Summon_Button and hide the loading indicator when analysis completes.

### Requirement 5: Optional AI Analysis With an API Key

**User Story:** As a developer, I want to optionally use my own OpenAI or Anthropic key, so that I can get deeper analysis than the built-in rules provide.

#### Acceptance Criteria

1. THE CodeSeance SHALL provide an API_Key_Field that accepts up to 256 characters and a Provider selector with exactly two options, OpenAI and Anthropic.
2. WHEN the user activates the Summon_Button while the API_Key_Field contains at least one non-whitespace character, THE Analyzer SHALL send the analysis request to the AI_Analyzer for the selected Provider.
3. IF the selected Provider rejects the API key, THEN THE CodeSeance SHALL display an error message indicating that the key is invalid, SHALL keep the API_Key_Field value unchanged, and SHALL display a control that continues the analysis with the Heuristic_Analyzer.
4. IF the AI_Analyzer does not return a response within 30 seconds of the request being sent, THEN THE CodeSeance SHALL cancel the request, display a message indicating that the request timed out, and display no Ghostly_Anomaly results from that request.
5. IF the AI_Analyzer response contains items that do not match the Ghostly_Anomaly structure, THEN THE CodeSeance SHALL discard those items, display every conforming item, and display a message stating the number of discarded items. IF the response cannot be read as Ghostly_Anomaly items at all, THEN THE CodeSeance SHALL discard all items and display a message stating that all items were discarded.
6. THE CodeSeance SHALL keep the API key in memory only for the current Session, SHALL clear the API key when the current Session ends, SHALL NOT write the API key to browser local storage, cookies, or the server, and SHALL NOT send the API key to any destination other than the selected Provider.

### Requirement 6: Ghostly Anomaly Cards

**User Story:** As a developer, I want each bug shown as a clear anomaly card, so that I can understand what is wrong and how to fix it.

#### Acceptance Criteria

1. WHEN the Analyzer completes and returns results, THE CodeSeance SHALL display one Ghostly_Anomaly card for each detected bug, ordered by line number ascending, with no card duplicated for the same bug.
2. THE Ghostly_Anomaly SHALL display the line number, Ghost_Name, Severity_Rank badge, Horror_Narrative, Technical_Explanation, and Fixed_Patch, each as a visible, non-empty field.
3. THE Ghostly_Anomaly SHALL display the Severity_Rank badge with exactly one of the text values "Poltergeist", "Banshee", or "Eldritch".
4. WHEN the Severity_Rank is Poltergeist, THE CodeSeance SHALL render the badge with a muted color, WHEN the Severity_Rank is Banshee, THE CodeSeance SHALL render the badge with a mid-tone color, and WHEN the Severity_Rank is Eldritch, THE CodeSeance SHALL render the badge with a high-contrast color, such that the three badge colors are pairwise distinguishable.
5. WHEN the user activates the line number of a Ghostly_Anomaly, THE Code_Editor SHALL scroll the editor view to that line within 500 milliseconds and highlight that line until the user activates a different Ghostly_Anomaly line number or closes the editor.
6. IF the Analyzer returns zero detected bugs, THEN THE CodeSeance SHALL display no Ghostly_Anomaly cards and display a message indicating that no bugs were detected.

### Requirement 7: Spirit Narration With Speech Synthesis

**User Story:** As a developer, I want to hear the ghost narrate its story, so that the reviewer feels immersive.

#### Acceptance Criteria

1. WHERE the browser supports window.speechSynthesis, THE CodeSeance SHALL display one Listen_Button on each Ghostly_Anomaly card.
2. IF the browser does not support window.speechSynthesis, THEN THE CodeSeance SHALL hide every Listen_Button and display the Horror_Narrative of each Ghostly_Anomaly card as text only.
3. WHEN the user activates a Listen_Button, THE Spirit_Narrator SHALL read the Horror_Narrative of that card aloud with a pitch value between 0.4 and 0.6 inclusive, on a scale where 1.0 is default.
4. WHEN the Spirit_Narrator reads a Horror_Narrative aloud, THE Spirit_Narrator SHALL use a speaking rate between 0.7 and 0.85 inclusive, on a scale where 1.0 is default.
5. WHEN the user activates a Listen_Button on a card while speech from a different card is playing, THE Spirit_Narrator SHALL stop the current speech and then start reading the Horror_Narrative of the newly activated card.
6. WHEN the user activates the Listen_Button on a card whose Horror_Narrative is currently being read aloud, THE Spirit_Narrator SHALL stop the speech and not restart it.

### Requirement 8: Exorcising a Bug

**User Story:** As a developer, I want to exorcise a bug with one click, so that the fix is applied and I can see what changed.

#### Acceptance Criteria

1. WHEN the user activates the Exorcise_Button on a Ghostly_Anomaly card that is not yet exorcised, THE CodeSeance SHALL replace the affected lines in the Code_Editor with the Fixed_Patch and leave all other lines unchanged.
2. WHEN an Exorcism completes, THE Code_Editor SHALL highlight the replaced lines for 3 seconds and then remove the highlight.
3. WHEN an Exorcism completes, THE CodeSeance SHALL play a celebration animation for 2 seconds and display a message stating that the spirit has been exorcised.
4. WHEN an Exorcism completes, THE CodeSeance SHALL mark the Ghostly_Anomaly card as exorcised and make its Exorcise_Button unable to be activated.
5. IF the text of the affected lines differs from the text recorded for the Ghostly_Anomaly at analysis, THEN THE CodeSeance SHALL refuse the Exorcism, leave the Code_Editor content unchanged, and display an error message stating that the code has changed since analysis.
6. WHILE the operating system reduced-motion preference is enabled, THE CodeSeance SHALL replace the celebration animation with a static message stating that the spirit has been exorcised.

### Requirement 9: Error Handling and Feedback

**User Story:** As a developer, I want clear messages when something goes wrong, so that I know what to do next.

#### Acceptance Criteria

1. WHEN the user activates the Summon_Button while the Code_Editor contains no characters or only whitespace, THE CodeSeance SHALL display within 1 second a message stating that the Code_Editor is empty and asking the user to paste code or choose a Cursed_Sample, and SHALL leave the Code_Editor content unchanged.
2. IF the Heuristic_Analyzer throws an unexpected error during analysis, THEN THE CodeSeance SHALL display within 1 second an error message indicating that analysis failed, SHALL keep the Code_Editor content unchanged, and SHALL keep the user able to activate the Summon_Button again.
3. THE CodeSeance SHALL display every user-facing error and status message in plain language that contains no stack trace, no internal exception class names, and no error codes.

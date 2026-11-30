# TAN-24 · Add a tagged finding (Note, Bug, Issue) from the keyboard — QA pack

This is the prep sheet for the exploratory session on the PR preview (QA column). It is not a list of scripted cases. The `@TAN-24` tests listed at the end already check the acceptance criteria (TAN-25's included) in CI. This session covers what those tests cannot judge: how taking notes feels during a real session, odd text, and steps in an odd order.

- **Build under test:** the Workers Builds preview of the TAN-24 PR (branch `TAN-24-tagged-findings`, https://tan-24-tagged-findings-tansa.jchevi.workers.dev).
- **Browsers:** Chrome and Edge on Windows. Light theme only: there is no dark theme before v0.2.
- **Before each charter:** clear site data (DevTools → Application → Storage → Clear site data), then start a new session.

## Charters

**1. A real session, keyboard only**
- **Explore:** taking findings during 20 minutes of real testing on any public demo shop.
- **With:** the keyboard only: N to write, Alt+1/2/3 to tag, Enter, Shift+Enter; a run of several Bugs, then a plain Note right after them.
- **To discover:** whether a finding takes under 5 seconds (spec goal 2), whether the tag staying selected after a save (decision 5) makes you save a Note as a Bug by mistake, and whether N ever steals a letter you were typing.

**2. The list grows**
- **Explore:** the findings list and the filter with 30 or more findings.
- **With:** the long, emoji and RTL texts below, indented steps pasted from a text editor, filtering by each tag while saving new findings.
- **To discover:** whether the note input ever hides the last finding, whether long text wraps without sideways scroll, whether a finding saved while a filter hides it is confusing, and whether BUG numbers stay in order.

**3. Keyboard, screen reader and layout**
- **Explore:** the note input, the tag pills and the filter.
- **With:** Tab and arrow keys, then Narrator (Win + Ctrl + Enter), in Chrome and Edge; zoom at 100 %, 150 % and 200 %; a window about 400 px wide and a short one (1366 × 768).
- **To discover:** whether the pills are announced as "Type, Bug, 2 of 3" and "Show, Issue, 4 of 4", whether the focus ring is always visible, and whether the input row wraps cleanly when narrow.

## How keyboard focus moves (expected, not a bug)

- **N** jumps to the note input from anywhere on the Session screen, including after clicking a tag or a filter pill. It does nothing while you type in the input (an "n" is typed).
- **Alt+1 / Alt+2 / Alt+3** pick Note / Bug / Issue from anywhere on the screen. Focus does not move.
- **Tab** from the note input goes to the selected tag pill (one Tab stop for the three), then to Save. **Arrow keys** move between tags, as in any radio group.
- **Shift+Tab** from the note input goes back to the selected filter pill (one Tab stop for the four).
- After a save, focus stays in the note input, also when you clicked Save.

## Risks the automated tests do not cover

- **The selected tag stays after a save** (decision 5). It is the owner's choice "for now". If it leads to a wrong tag in this session, report it as an Issue.
- **A filter hides a new finding.** With "Issue" selected, a saved Note is stored but not listed until All. Decided, but check how it feels.
- **The sticky note input** covers the list while you scroll. At the end of the page the last finding must sit above it.
- **Long or unbroken text** (the very long row below) must wrap inside the column, never scroll sideways.
- **Pasted text** keeps its line breaks and indentation (`pre-wrap`).
- **Typing while a save runs.** Text added at the end stays in the input after the save. If you edit the start of the text while it saves (rare: saves take milliseconds), the whole text stays, including the part already saved, and the next Enter saves a near-duplicate. Known; report it as an Issue if it happens.
- **IME input** (Japanese with the Windows IME): Enter that confirms a word must not save the note.
- **Reload mid-typing.** Unsaved text is lost on reload; that is expected in v0.1 (no drafts). Saved findings must all come back, in order, with the same times.
- **Pause** does not exist yet (TAN-22). The times are `+MM:SS` of session time.
- **Earlier features.** The timer, End session, the charter and context cards are unchanged (TAN-18 to TAN-21).
- **Windows high-contrast mode (forced colors).** The selected pill must still be told apart (border and bold).

## Test data (fictional e-commerce, ready to paste)

| Case | Text |
| --- | --- |
| Normal | WELCOME10 applies 10% to the subtotal including VAT. |
| Whitespace only | `     ` (spaces), then a line break with spaces |
| Very long | The checkout total does not update after removing an item with SPRINGSALE2026FREESHIPPINGONALLITEMSWITHNOMINIMUMORDERFORRETURNINGCUSTOMERS applied and then switching the currency to EUR and back to USD twice |
| Steps (paste) | `1. Add two items`<br>`   - one on sale`<br>`2. Apply WELCOME10`<br>`3. Remove the sale item` |
| Emoji | The gift card page shows 🎁 but the balance is €0.01 💳 👍🏽 |
| RTL (Arabic) | لا يتم تحديث المجموع بعد إزالة منتج |
| RTL (Hebrew) | הסכום לא מתעדכן אחרי הסרת פריט |
| Japanese (IME) | カートの合計が更新されない |

## Oracles

Oracles are the rules that tell you whether what you see is a bug. If what you see does not match an oracle, it is a Bug. If no oracle covers what you see and it still feels wrong, it is an Issue.

| Situation | What should be true | Source |
| --- | --- | --- |
| N with no field focused | The note input is focused and empty; no "n" is typed. | Ticket; spec R3 |
| Typing an n in a field | It is typed; focus does not move. | Ticket |
| Shift+Enter / Enter | Shift+Enter adds a line; Enter saves, empties the input and keeps focus. | Ticket; spec R3 |
| Only spaces or line breaks | Nothing is saved. | Ticket |
| A new session | Note is selected. | Ticket; decision 2026-11-30 (tag stays) |
| After a save | The selected tag stays. | Decision 2026-11-30 (tag stays) |
| Time of a finding | `+MM:SS` of session time when it was saved; the same after a reload. | Spec R3; decision 2026-11-30 (derived time) |
| Bugs | Numbered BUG-01, BUG-02… in time order within the session. | Ticket |
| Filter | Only findings of the chosen tag; "No findings with this tag." when none; no filter before the first finding. | Ticket; decision 2026-11-30 (filter) |
| Double Enter or double click | One finding saved. | Decision 2026-11-30 (shortcuts) |
| Look | Pills 64 × 30 with half-circle ends, no dot; selected: tint, 2 px border, bold; the note input has a grey outline. | Decisions 2026-11-30; Mockup departures |
| Long, emoji or RTL text | Wraps inside the column; the tag pill and time stay aligned. | None. A mismatch is an Issue, not a Bug. |

## Coverage matrix

Mark each cell when checked: ✓ ok, ✗ bug or issue (with its key), – not applicable.

| Criterion / risk | Chrome 1440 | Edge 1440 | Chrome 400 px | Edge 1366 × 768 | Zoom 200 % | Narrator | Forced colors |
| --- | --- | --- | --- | --- | --- | --- | --- |
| N focuses the input / does not steal typing | | | | | | | – |
| Enter saves, Shift+Enter adds a line | | | | | | | – |
| Empty notes not saved | | | – | – | – | – | – |
| Default tag and tag staying after a save | | | | | | | |
| Alt+1/2/3 and click change the tag | | | | | | | |
| BUG-nn per session | | | – | – | – | | – |
| Filter by tag | | | | | | | |
| Long, emoji, RTL, IME text | | | | | | – | – |
| Earlier features (TAN-18 to TAN-21) | | | | | | – | – |

## Already automated (skip these)

Playwright (`e2e/findings.spec.ts`):
- `@TAN-24 N focuses the note input when no field is focused, also from a filter`
- `@TAN-24 Shift+Enter adds a line and Enter saves with both times`
- `@TAN-24 the session-relative time leaves out paused time`
- `@TAN-24 a note with only spaces or line breaks is not saved`
- `@TAN-24 typing n in the note input types it and keeps focus`
- `@TAN-24 a new finding is tagged Note, and Note is selected again after a reload`
- `@TAN-24 the selected tag stays after a save`
- `@TAN-24 Alt+1, Alt+2, Alt+3 and a click change the tag`
- `@TAN-24 the second Bug of a session is BUG-02, whatever other sessions hold`
- `@TAN-24 filtering by Issue lists only Issues`
- `@TAN-24 a filter with no match says so, and no findings means no filter`
- `@TAN-24 findings are listed by time, not by insertion order`
- `@TAN-24 a double Enter or a double click saves the finding once`
- `@TAN-24 a failed save says so and keeps the text`
- `@TAN-24 text typed while a save runs is kept`
- `@TAN-24 findings that cannot be read say so`
- `@TAN-24 holding N down does not type into the note input`
- `@TAN-24 selected tags and filters use the approved borders`
- `@TAN-24 a focused tag or filter shows the focus ring`

Vitest: session time at an instant (`src/features/timer/elapsed.test.ts`); BUG numbers per session, the filter match and which elements count as typing targets (`src/features/session/findings.test.ts`).

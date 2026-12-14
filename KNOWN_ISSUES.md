# Known issues (parked, noted 2026-12-11)

## To fix
- Phone: the app never asks for persistent storage, so the browser can evict its data.
- Day title has no year.
- Refreshing after midnight can reopen yesterday (the date stays in the URL).
- An open month view does not move to the new month at midnight.
- Small touch targets on phone.
- Each keystroke in a month note writes the sync file.

## Sync limits
- Not a merge: if both sides changed the same field, the replayed edit wins.
- Unsynced edits from before a reload become a backup (restore by Import, which replaces).
- Syncthing can change the file between the app's read and write.
- Syncthing conflict copies (`*.sync-conflict-*`) are ignored.
- Phone sync is manual (Export / Import replaces everything).
- Delete data empties the linked file; other devices get it without making a backup.

## Other limits
- Undo/redo history is lost on reload.
- Backups live in browser storage only.
- A task pinned to a past day shows only on that day.
- Desktop may ask to reconnect the sync file after a restart.
- UI tests cover components in jsdom only; no real-browser tests in the repo.
- `npm audit`: moderate advisories in build tooling (`vite-plugin-pwa` -> `workbox-build`).

## Never verified
Real phone, Safari/iOS, Firefox, real file pickers, Syncthing, print on paper.

## Next features

### Repeating items (brainstormed 2026-12-13, not started)

**Goal:** plan things that happen regularly (gym, rent) and see them on every matching day, without filling the planner or `planner.json`.

**The problem**
- A normal task is one saved entry on one date, so "every day" would mean about 365 entries a year per item, roughly 100-200 KB with their change logs (estimate).
- Unfinished tasks move to today. A daily task missed for 5 days would show up 5 times.
- Two synced devices could each create the same day's entry: a duplicate, or a file the app rejects if the ids match.
- A regular thing is not really a plan. Mixed in with tasks it hides what is special about a day and makes every month look busy.

**Approaches considered**
| | Idea | Why / why not |
|---|---|---|
| A | Create every copy in advance | Simple, but the file grows most and a change means editing every copy |
| B | Save a rule; save a day only when it is ticked or edited | Small file, but needs "only this one or all?" questions |
| C | Create the next one when this one is done | Tiny, but future ones cannot be seen in the calendar |
| D | Save a rule; create a real task only when its day arrives | Simple to use, but still about 365 entries a year, and missed ones need a policy |
| **E** | **Save only the rule; show it as a reminder, never as a task** | **Leaning towards this: no growth, no missed copies, no duplicates. Cannot be ticked** |

**How E would look**
- Day: a quiet "Regular" section, separate from tasks. No checkbox, no carry-over.
- Month: a small repeat mark, left out of task counts and jump buttons.
- List: each item once, at the top. Past days: not shown.
- Adding: type it, e.g. "Gym every mon wed 7am", with a preview before Enter.
- Repeats: daily, weekdays, chosen weekdays, monthly (the 31st becomes the last day of shorter months). Not at first: end dates, every 2 weeks.
- "Add as task" turns one day's item into a normal task, for things that must not be missed (rent).
- Anything special about a day goes in that day's notes.

**Open question: do we want a log of what was done?** E saves nothing per day, so a log needs one of these:
1. No log.
2. A "done today" tick that resets daily: no growth, but no history.
3. A list of done dates per rule: a real log that grows slowly. The info popup would show the count and a "Delete old entries" button (older than 30 days, or all), with a backup first because undo handles one item at a time. **Probably the best fit.**

**Before release:** update the app on every device first. Older versions drop fields they do not know, so one edit there would erase the rules from the shared file.

## Optional ideas
- Tasks shown in month cells.
- Several planners / folder linking (dropped in favour of one `planner.json`).

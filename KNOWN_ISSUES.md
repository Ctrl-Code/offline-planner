# Known issues (parked, noted 2026-12-11)

## To fix
- Phone: the app never asks for persistent storage, so the browser can evict its data.
- Day title has no year.
- Refreshing after midnight can reopen yesterday (the date stays in the URL).
- An open month view does not move to the new month at midnight.
- The selected day's note stays open after changing month.
- Small touch targets on phone, e.g. month day numbers.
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
- No UI/browser tests in the repo.
- `npm audit`: moderate advisories in build tooling (`vite-plugin-pwa` -> `workbox-build`).

## Never verified
Real phone, Safari/iOS, Firefox, real file pickers, Syncthing, print on paper.

## Optional ideas
- Tasks shown in month cells.
- Several planners / folder linking (dropped in favour of one `planner.json`).

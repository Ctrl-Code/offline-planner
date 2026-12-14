# Guide

How every part of the app behaves. For an overview, see the [README](../README.md).

## Run

```sh
npm install
npm start         # build, then serve the installable production build on http://localhost:3011
npm run dev       # dev server on http://localhost:3011 (also bound on 0.0.0.0); no manifest or service worker, so not installable
npm test          # 167 unit and component tests (dates, time, routes, planner logic, sync engine, undo/redo, delete, views and popups)
npm run build     # type check + production build in dist/
npm run preview   # serve dist/ on port 3011
```

The service worker, `crypto.randomUUID` and the File System Access API need a secure context: use `localhost` or HTTPS, not a plain-HTTP LAN address.

## Install as an app

Run `npm start` (stop `npm run dev` first; both use port 3011) and open `http://localhost:3011`. Only the production build has the manifest and service worker; the dev server does not.

- **Desktop Chrome/Edge:** click **Install app** in the header, or the install icon in the address bar. The button is hidden once installed and in browsers without an install prompt.
- **Safari on macOS 14+:** File → Add to Dock.
- **Android Chrome:** **Install app**, or menu → Install app / Add to Home screen.
- **iPhone/iPad:** there is no install prompt. In Safari tap Share → **Add to Home Screen** (iOS 16.4+ also from other browsers' share menu). **Install app** shows these steps.

The app is installed per origin, and data is stored per origin: `localhost:3011`, `127.0.0.1:3011` and any HTTPS address are separate apps with separate data (move data with Export/Import or the sync file). A new build reaches the installed app on its next start.

After installing, the service worker keeps serving the built app on `localhost:3011`, also when `npm run dev` runs there later. To see dev changes, unregister it (DevTools → Application → Service workers) or use another browser profile.

### Phone: needs HTTPS or localhost

A phone that opens the container over plain `http://<LAN-IP>:3011` **cannot install the app**: that is not a secure context, so the service worker never registers and there is no offline copy. At most the browser adds a home-screen shortcut that needs the server running and reachable. Simplest real options:

- **Android, USB cable:** on the host, `adb reverse tcp:3011 tcp:3011`, then open `http://localhost:3011` in Chrome on the phone. `localhost` counts as secure. Needs USB debugging enabled.
- **HTTPS tunnel (Android and iOS):** e.g. `tailscale serve 3011` on the host (HTTPS enabled for the tailnet) gives a stable `https://<machine>.<tailnet>.ts.net` reachable from your tailnet devices; `cloudflared tunnel --url http://localhost:3011` gives a public HTTPS URL that changes on every run, so an app installed from it stops working when the URL changes.
- **Host it:** put `dist/` on any static HTTPS host that serves `index.html` for unknown paths.

A self-signed certificate on the LAN address does not help: Chrome refuses to register a service worker on a certificate it does not trust.

## Look

Follows the Cerulean Flow design in `design-system/` (light and dark). Tokens: `tailwind.config.js`, colour values per theme in `src/index.css`. The `touch:` variant gives touch screens larger targets and 16px fields at any width. Fonts (Bricolage Grotesque, Cabin, DM Mono) come from `@fontsource` packages and are precached; icons are inline SVG. No CDN.

## Link the Syncthing file (desktop Chrome/Edge)

1. Put the app's data file in a folder Syncthing shares, e.g. `~/Sync/planner.json`.
2. Click the link icon in the header:
   - **Open existing file…** for a `planner.json` that already exists (it is loaded, never replaced by empty data; if this device has newer data you are asked which to keep). When both hold different data, the version not kept is saved as a backup.
   - **Create new file…** to make a new one.
3. Every change is written to the file. Before each write, and whenever the window regains focus, the file is read again and its text compared with what this device last read or wrote. If it differs, it changed elsewhere (whatever its timestamp, so a device with a slow clock is noticed): it is loaded and your unwritten edits are applied on top, then written. This device remembers that text across reloads; edits from before a reload cannot be replayed, so if the file changed meanwhile they are saved as a backup and the file is loaded. There is no item-level merge, so avoid editing on two devices at once.
4. After a reload the browser may ask for permission again: click **Reconnect**. Editing is paused until then, so stale local data cannot overwrite newer data in the file.

A file that is not valid planner JSON is never overwritten; the app shows an error until it is fixed or unlinked.

## Keyboard

`←`/`→` previous/next day (month in month view), `N` new task, `M` day/month, `L` list, `T` theme (arrows do nothing in the list).
`Ctrl`/`⌘`+`Z` undo, `Ctrl`/`⌘`+`Shift`+`Z` or `Ctrl`+`Y` redo. All are ignored while typing in a field (a focused checkbox does not count); the single-key ones also ignore modifier keys.

## URLs

`/day/2026-12-11`, `/month/2026-12` and `/list`. `/` and invalid paths show today; old `/#/day/…` links are redirected. Browser Back/Forward move between pages you viewed. Hosting needs to serve `index.html` for unknown paths (Vite dev, preview and the service worker do) and the app must be at the root of its origin.

## Navigation window and Archive

The planner is navigable only within 12 whole months either side of today's month (today 2026-12-11: 2025-12-01 to 2027-12-31). Prev/next buttons and arrow keys stop at the edges, Today/openDay/undo navigation and URLs clamp into the window (an out-of-window `/day/…` or `/month/…` URL is replaced by the nearest in-window one), and task date pickers and Previous/Tomorrow cannot move a task out of it. The List view shows only in-window tasks.

Tasks dated outside the window are **archived** (computed, nothing is stored). In dev mode only, Settings → **Archive** lists them by date with a **Delete** button each (undoable); undoing a change to an archived date only shows the notice. **Add sample tasks** in that dialog adds five `Sample: …` tasks outside the window (one undo step). Unfinished tasks before the window are still carried over to today as usual.

## Month view

Each day cell has two halves. The top one shows the date and its task counts and opens that day; the bottom one previews the notes and opens them in a popup, which saves as you type. Counts cover done and not-done tasks: clock + number for timed, list + number for untimed. A count appears only when above zero; on narrow screens the counts stack under the date. Screen readers hear e.g. "3 timed, 2 untimed tasks". Counts print too.

Above the grid: a month select and a year select (limited to the planner window), and buttons to the nearest earlier/later month that has tasks or notes (e.g. "Oct 2026 · 5 tasks · 1 note"; hidden when none). All hidden in print.

## List view

The **List** tab (`L`, `/list`) shows every task on every date, oldest first, under date headings (today is marked). Within a date: timed tasks by time, then untimed ones in stored order. Done tasks are struck through; carried-over tasks keep their badge. It is read-only and opens scrolled to today (or the next date that has tasks). Click or press Enter on a task to open its day with the task highlighted, the same highlight undo/redo uses.

## Undo and redo

Header buttons cover add, delete, tick/untick, rename, time change, moves to another day, and month notes (one step per editing session). The app jumps to the day or month concerned and highlights the entry.

- History is kept in memory only: a reload loses it. Import, linking a file and Delete all data clear it.
- Each step changes only its own task or note. If a sync has since changed what the step would revert, or removed the item, the step is dropped with a message.
- Undoing something that leaves an unfinished task in the past carries it over to today at once.

## Moving tasks between days

Each task has **Date…**, which opens a date field: pick any day and press Enter (or leave the field) to move it; Escape cancels. Unfinished tasks also have **← Previous** and **→ Tomorrow**. After a move the status line says where the task went; the page does not change. Undo/redo of a move jumps to the day and highlights the task.

Unfinished tasks from past days normally carry over to today. An unfinished task you move into the past is marked `pinned` and stays there until you move it to today or later. A device running an older version of the app drops the mark, and the task then carries over.

Carry-over is not counted as a change: it does not update "Last changed" and is not written to the file by itself, so a device that was off for days cannot look newer than the file just by opening. It reaches the file with your next real change.

## Delete data and clean logs

The header shows **Last changed** with the time of the last real change to the data (not carry-over, day switching or theme).

The Settings (hamburger) button at the right of the header opens a sidebar that slides in from the right (close it with a click outside it, Escape, or by choosing an item). It has **Archive** (dev mode only), **Clean logs** (after a confirmation, trims every task's modification log to its last entry; written to the sync file but not an undo step) and **Delete all data**, which opens a dialog that removes all tasks and notes after saving a backup in this browser. **A linked sync file is emptied too, so your other devices receive the empty planner** (they do not make a backup of their own). Nothing is deleted if the backup cannot be saved, or the file cannot be read or written, is corrupt, or needs Reconnect.

The same dialog lists the backups (including copies kept from unreadable saved data, and versions set aside by sync or linking as described above), each with **Download** and **Delete permanently**. A readable download can be restored with Import (it asks to confirm, since it is older than the current data). Permanent delete removes the app's stored copy; it is not a secure wipe and does not touch downloads or Syncthing's own versions. Clearing site data removes the backups.

## Dev mode

Hidden. Click **Today** 9 times within 3 seconds to toggle it (a notice says "Dev mode on/off"; the flag is kept in localStorage). When on, a small superscript "dev" appears next to the title (not printed) and the Settings sidebar shows **Archive**, whose dialog has **Add sample tasks**, and a **Test version** number at the bottom (`TEST_VERSION`, raised by hand to check that a change reached the browser). Logic lives in `src/lib/devMode.ts`.

## Task info

The info button on a task shows its fields and modification log. **Clear log** trims that log to its last entry (disabled when it has one entry or none). Like Clean logs it is saved to the sync file and is not an undo step.

## Browser limits

- File linking needs the File System Access API: Chromium desktop browsers only. Firefox, Safari and all mobile browsers get **Export JSON / Import JSON** in the header instead. Export downloads `planner.json`. Import validates the file and warns before replacing newer data with older (not when the current planner is empty).
- Syncthing conflict copies (`planner.sync-conflict-….json`) are ignored by the app; compare and remove them by hand.
- Data is always kept locally in IndexedDB (localStorage if IndexedDB fails). Clearing site data deletes it; export or link a file for a backup.
- iOS may evict storage of PWAs that are not used for weeks.

## Popups

All popups (notes, task info, delete data, archive, sync, settings, clean-logs confirmation) have no Close button: click outside or press Escape. Shared in `src/components/Modal.tsx`. On touch screens the page behind does not scroll, and the notes popup opens at the top to stay clear of the keyboard.

The bottom of the settings sidebar shows where the data lives (the linked file's name and last sync, or "This browser only"; browsers do not reveal the file's folder) and, below it, e.g. `Planner 1.0.0 · 4dd37bf · built Dec 13, 2026, 4:29 PM`: app version, git commit and build time (in your locale). A `+` after the commit means the build had uncommitted changes; the commit is omitted when built without git.

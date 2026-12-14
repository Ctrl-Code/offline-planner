# Offline Planner

A daily and monthly planner that keeps working with no internet. It installs like an app, has no accounts and no server, and your data stays on your device. If you want it on a second computer, it can sync through a plain JSON file.

![Month view with task counts and notes](docs/screenshots/month-desktop.png)

<table>
  <tr>
    <td><img src="docs/screenshots/day-phone.png" alt="Day view on a phone" width="260"></td>
    <td><img src="docs/screenshots/list-phone.png" alt="List of all tasks on a phone" width="260"></td>
    <td><img src="docs/screenshots/month-phone-dark.png" alt="Month view on a phone, dark theme" width="260"></td>
  </tr>
</table>

## Features

- **Day, month and list views**, each with its own link.
- **Quick add:** type `Call Sam 2pm` and the time is picked up.
- **Carry-over:** unfinished tasks move to today by themselves.
- **Undo and redo** for tasks, moves and notes.
- **Notes for each day**, and a change log for each task.
- **Works offline** after the first visit, and can be installed on a phone or computer.
- **Sync without a server:** link a `planner.json` in a Syncthing folder (Chrome or Edge on desktop), or use Export and Import anywhere.
- **Light and dark themes**, keyboard shortcuts, and a month page you can print.

![Day view on a desktop](docs/screenshots/day-desktop.png)

## Run it

```sh
npm install
npm start     # build and serve the installable app on http://localhost:3011
npm run dev   # dev server on the same port (no offline support)
npm test      # 167 unit and component tests
```

To use it offline on a phone, the app must be served over HTTPS. See [Install as an app](docs/guide.md#install-as-an-app).

## How it works

```text
 UI (React) ── edit ──▶ History ──▶ SyncEngine ──▶ IndexedDB
     ▲                                  │
     └────────── current planner ◀──────┤
                                        ▼
                              planner.json ◀─▶ Syncthing
```

The planner is one small object, and every edit is a function from the old planner to the new one. That one decision makes three things simpler:

- **Sync notices changes by content, not by clock.** Before each write the file is read again. If another device changed it, that version is loaded and this session's unsaved edits are applied on top. A corrupt file is never overwritten.
- **Undo is another edit, not a snapshot.** It reverses one task or note, and only if nothing else has changed it since, so it does not wipe out synced work.
- **The sync engine does not depend on the browser.** Storage, clock and file access are passed in, so the tests use fakes.

| Where | What |
|---|---|
| [`src/lib/sync.ts`](src/lib/sync.ts) | Sync engine: write queue, conflict handling, backups |
| [`src/lib/history.ts`](src/lib/history.ts) | Undo and redo |
| [`src/lib/planner.ts`](src/lib/planner.ts) | Data model, validation and edits |
| [`src/components/`](src/components) | Views and popups |

Built with React, TypeScript, Vite, Tailwind CSS and `vite-plugin-pwa`. React and three font packages are the only runtime dependencies.

## Limits

- **Sync is not a full merge.** If two devices change the same field, one change can win silently. It is meant for one person using one device at a time.
- **Linking a file works only in desktop Chromium browsers.** Others use Export and Import.
- **Not yet tested** on a real phone, in Safari or Firefox, or with Syncthing itself.

The full list is in [KNOWN_ISSUES.md](KNOWN_ISSUES.md), and every feature is described in the [guide](docs/guide.md).

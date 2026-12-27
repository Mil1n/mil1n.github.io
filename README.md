# MIL1N Project Hub

A responsive catalog of Mil1n's public GitHub repositories with browser builds under `apps/`. Each app's `SOURCE.txt` records its source repository and commit. Original project and third-party licenses remain alongside the static builds. The catalog reads the public GitHub API without a token and falls back to the checked-in projects.json. Favorites and theme are stored locally.

Server-only features are not hosted by GitHub Pages; Windows downloads link to the original releases. Public repository entries are updated dynamically, while changes to app snapshots should be built and verified before publishing.

## MIL1N OS

Install the PWA from a supported browser or add it to the iOS home screen. Ctrl+K opens the launcher.
The root service worker caches only the portal shell (not child apps, API requests or personal data).
The version center compares each published commit recorded in versions.json against the current public default branch. The browser asks GitHub without a token and gracefully falls back to the last verified snapshot.

### Refresh browser snapshots

Run `python tools/sync_apps.py --plan` to see changed source commits. `--apply --repo NAME` stages a changed browser app in a local portal checkout; it does not push. Use the existing public allowlist. If the public GitHub listing is unavailable, supply a fresh repository list from the authenticated GitHub connector with `--public-repos-json PATH`. Verify the app through its browser entry point, review the changed tracked files, and publish only successful builds. Never publish private sources.

## Desktop 2.1

Open /desktop/ for the windowed workspace, draggable snapped shortcuts, customizable wallpapers and Dock. Browser app windows embed the existing same-origin builds. Preferences are stored locally. Game Center reads documented local game progress fields without transferring them; the local profile is not a server account. The Raspberry Pi backend and account synchronization require separate authenticated deployment and are not linked to this public static site yet.

## Desktop 2.2

Workspaces store their own shortcuts, Dock, wallpaper, window layout and open-window list independently. Existing live windows are preserved while switching spaces; a browser app uses one live frame globally to prevent two stale instances overwriting shared local saves. Opening an already live app in another workspace transfers its window; reloading restores the saved window list, not unsaved changes inside apps. The Store installs/removes desktop shortcuts only; it does not delete applications or their data. Notification Center uses local To-Do deadlines, Timer history and known version comparisons; no private data is transmitted to a server. MIL1N Drive remains disconnected until a private backend is deployed.

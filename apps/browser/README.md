# MIL1N Browser

A browser-style local launcher for MIL1N OS. Open an HTTPS site, search with DuckDuckGo or Google, visit frequently used apps, and organize domain bookmarks. External links launch the normal browser in a separate tab with no opener or referrer, by explicit request. This is not a new rendering engine, an embedded third-party browser, a proxy, or an incognito browser.

- RU/EN interface with compact responsive layout; the first launch follows the MIL1N OS language, with an independent explicit override.
- Back/forward select previously requested destinations for the current launcher session. They do not control the real browser's tabs.
- HTTPS URLs and search queries are validated; other URL schemes and credentials-in-URL are rejected. Only explicitly clicked destinations are opened. No scripts, assets, search suggestions or webpages are fetched from third parties by the launcher.
- Bookmarks retain site origins (scheme/hostname/port) or known MIL1N app identifiers only. Local history is opt-in and likewise stores no paths, queries, fragments or search terms. History/bookmarks can be cleared; private mode hides these lists, clears session navigation, and pauses app recording. It is not private browsing in the external browser, which has its own data/privacy settings.
- All persistence is browser-local. There is no account, server, sync, or credential storage.
- The OS catalog integrates the app at `apps/browser/`.

Run the local logic tests with `node --test apps/browser/core.test.mjs` from the portal root. Preview by serving the portal over HTTP on loopback; the app is not intended for direct file:// use.

The optional UI smoke test runs with `CHROMIUM=/path/to/chromium python apps/browser/ui-smoke.py` (Python Playwright installed). It uses loopback-only requests and mocks external tab opening, checks persistence/clear/private mode, and verifies narrow layouts.

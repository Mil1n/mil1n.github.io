# MIL1N Lab
Local HTML/CSS/JS mini-app editor, with an explicit Run button. The preview is a **restricted interpreter**, not a general JavaScript runtime. It accepts a small allowlist of HTML elements (no links, forms, scripts, images, imports), simple CSS declarations (no URLs, at-rules, custom properties, or resource loading), and one JS-shaped helper call per line:
- `text("target", "Hello");`
- `onClick("button", "target", "Hello");`
- `counter("button", "output");`

The compiler constructs a controlled preview with no user script execution, an opaque-origin `sandbox=allow-scripts` iframe, and a restrictive CSP with a fixed hash for the interpreter; compiled previews run offline without fetching any script. There is no direct parent, OS, storage, network, or popup access from the supplied source. The sandbox is not general CPU isolation. Input size and complexity are bounded. This is intentionally unsuitable for arbitrary web frameworks.

Drafts are saved explicitly in local browser storage, never synced. Do not enter credentials or sensitive data. Import, restore and load do not execute; editing stops the prior preview. JSON export preserves raw HTML/CSS/JS for independent editing. The HTML download compiles the safe, playable preview, not arbitrary source script execution.

API Playground: synthetic HTTP 200/404/429 GET/HEAD examples. Optional explicit GET/HEAD requests only to same-origin public `/projects.json` and `/versions.json`, with omitted credentials, redirect rejection, no-store, 8-second timeout, and bounded 32 KiB text; no arbitrary endpoints or private data. No live request occurs automatically.

RU/EN follows the OS language on startup. Runs on the native OS or a static web server; no installation required. Test with `python3 tests/ui.py` from this folder (requires Python Playwright, Chromium path via CHROMIUM env).

![Lab preview](../../docs/lab.webp)

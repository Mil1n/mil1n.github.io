# MIL1N Dev Toolbox

A compact RU/EN offline-ready collection of developer text utilities for MIL1N OS.

- JSON syntax validation, formatting, recursive key sorting and minification. Uses JavaScript JSON semantics; validation accepts syntactically valid JSON, while formatting rejects non-finite numbers and unsafe integers. Duplicate keys resolve to the last value and decimal arithmetic precision is limited to JavaScript numbers. Keep the original data when exact decimal/key ordering is essential.
- Line-based diff for up to 300 lines / 100,000 characters per input; output rendered as text, never executable code or markup.
- Regular expression tester powered by a disposable Worker with 700 ms time budget. Supports JavaScript flags `gimsuy`, 512 pattern characters, 20,000 input characters and at most 200 matches. Without `g`, returns the first match. Positions use JavaScript UTF-16 code-unit indexing.
- UTF-8 Base64, URL component encoding, cryptographically generated UUID v4 and SHA-256 via Web Crypto (HTTPS or localhost). Base64 and URL encoding are not encryption; SHA-256 is not password protection.
- Copy and local download of results, explicit examples, a clear button for every tool and responsive layout for small windows/mobile.

All input stays in the open browser tab, is not persisted or sent to external services. No execution of pasted code, no third-party content or analytics. Do not paste credentials, secrets or production customer data. Language changes are in-memory.

Serve the portal directory with an HTTP loopback server and open `/apps/dev-toolbox/`. Run `node --test apps/dev-toolbox/core.test.mjs` from the portal root. The optional browser smoke test uses Python Playwright, blocked external requests, and `CHROMIUM=/path/to/chromium python apps/dev-toolbox/ui-smoke.py`.

![Интерфейс приложения](../../docs/dev-toolbox.webp)

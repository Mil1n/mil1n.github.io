# MIL1N Sync / Raspberry Pi

The browser utility works without a server via encrypted portable files. It reads only manually chosen site language/theme, desktop accent/motion and zoom settings, Studio Markdown, and individually selected existing Drive text files. Nothing is selected initially. Existing custom wallpaper is preserved; Studio notes and Drive files are imported as copies. No account IDs, profile, browser history, chats, API tokens, passwords or finance stores are read. **Do not select documents that contain secrets.** This is not a complete OS snapshot or automatic sync.

## Local server (optional)

Python 3 standard library only. Run tests: `python3 -m unittest -v`. On the Pi, use a private directory with permissions 0700. Store a random owner secret (at least 32 characters) securely outside Git, set `MIL1N_SYNC_TOKEN` in the service environment, then launch `python3 sync_server.py`. Default listener is loopback `127.0.0.1:8765`, database `sync.sqlite3`, CORS origin exactly `https://mil1n.github.io`. Override via `MIL1N_SYNC_DB`, `MIL1N_SYNC_PORT`, `MIL1N_SYNC_ORIGIN`; no wildcard origins. For local browser tests specify its exact loopback origin. Never commit the token or database.

For real remote access, an owner-managed authenticated HTTPS reverse proxy or private VPN HTTPS endpoint is required; do not expose the Python port directly. Restrict network access/rate limits at the proxy, terminate TLS, forward only the required path/methods, configure exact CORS origin. No automatic Pi deployment, network exposure, DNS or TLS setup is included here. The service stores only one opaque encrypted snapshot with monotonically increasing revision. PUT requires the current revision via If-Match, concurrent updates cause HTTP 409. It cannot decrypt or merge packages, and updating the snapshot replaces the previous ciphertext. Keep independent backup files; back up the SQLite database privately. Token authenticates requests and is not the encryption password. Token/passphrase are entered manually and not saved by the app. Clear fields when finished.

## Перенос между ПК

Открой Sync, выбери нужные настройки/конкретные файлы, придумай пароль (лучше длинную случайную фразу) и скачай пакет. На другом ПК открой пакет, введи пароль и проверь предварительный просмотр. По умолчанию локальные настройки не меняются; выбери только нужные замены. Файлы и заметки попадут в новую папку Drive. Закрой другие вкладки MIL1N перед применением, затем обнови рабочий стол. Сервер не обязателен.

Шифрование: AES-256-GCM, PBKDF2-SHA256 600 000 итераций, случайная соль 16 байт и IV 12 байт. Пакеты ограничены по размеру и версии. Утерянный пароль не восстанавливается. Приложение не обеспечивает защиту от скомпрометированного браузера/самого сайта. Сервер хранит только шифротекст, но видит размер пакета и время запросов. Не передавай владельцу сервера или другим людям пароль от пакета.

Optional browser regression (requires Playwright and Chromium): run `python3 browser_test.py` from this directory; set CHROMIUM_PATH if using a system executable. It serves only synthetic fixtures on ephemeral loopback ports and exercises local export/import plus explicitly confirmed server requests.

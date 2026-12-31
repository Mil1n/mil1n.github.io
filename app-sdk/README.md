# MIL1N Native App SDK v1

MIL1N OS 4 adds Documents, Slides, Photo Studio and App Builder as fixed launch targets. NEXUS adds Planner. Generated mini-apps never become trusted SDK senders or targets.

NEXUS has a **separate, explicit file handoff**: [drive-bridge.mjs](drive-bridge.mjs) and [drive-client.mjs](drive-client.mjs). Only Documents can request a Markdown or raster PDF copy, and PDF Studio can select one confirmed PDF or save a processed copy. Exact current live frame and route, origin, MIME, file name, size and PDF signature are checked; a parent dialog confirms every transfer. No generic file list is sent to the app, and v1 launch SDK remains unchanged. This cooperative same-origin bridge is not a security sandbox for hostile code.

ATLAS adds fixed Project Manager and Workspace Studio launch targets and a separate Security Center policy. The desktop passes an authorization callback to each bridge after validating the exact real sender and typed request. A disabled or corrupt policy denies new requests; the file bridge checks again immediately before reading/committing and before returning file bytes. Valid denied requests receive an unavailable result, unknown origins/routes remain ignored. Existing confirmation, replay, origin, sender and target checks still apply. The policy controls only these four cooperative bridge capabilities, not browser-wide permissions or same-origin code isolation.

A tiny capability bridge for **trusted, currently open native MIL1N OS apps**. It supports only one typed action: requesting that the parent desktop open a fixed, catalogued list of known app IDs. It does not expose any storage, filesystem, commands, network, secrets, arbitrary URLs, code execution or app-internal actions. The timer in Flow and Command Center is local UI state, not an SDK action.

## Protocol

Client requests, with exact own keys:

```ts
type OpenAppsRequest = {
  channel: "mil1n.native.v1";
  version: 1;
  type: "open-apps";
  requestId: string; // randomly generated, 16–80 bounded alphanumeric/_/- chars
  apps: string[]; // 1–5 unique exact IDs from APP_TARGETS
}
type Result = {
  channel: "mil1n.native.v1";
  version: 1;
  type: "result";
  requestId: string;
  code: "ok" | "partial" | "unavailable" | "rate-limit" | "replay" | "error";
  opened: string[]; // only IDs from the original request, in launch order
}
```

`protocol.mjs` defines the immutable catalog and validators. Sender allowlist is intentionally only `MIL1N-Flow` (/apps/flow/) and `MIL1N-Command-Center` (/apps/command-center/), with exact index aliases. The tools cannot open themselves or each other recursively. Target IDs and corresponding routes are fixed: `validTarget` verifies the actual catalog entry's repo, slug or known system type. A target cannot be supplied as an URL or arbitrary custom app id.

In a standalone app, SDK returns `standalone` without attempting to open a popup. Inside the desktop, the client validates parent window identity, exact same-origin reply and matching request id. It performs one request; timeout is not proof nothing opened, and is never automatically retried.

## Parent integration (desktop.js)

Install the bridge after the current OS window map and app map are defined. The integration must derive sender identity from the **actual current live frame**, not from request data or claimed sender name:

```js
import('/app-sdk/bridge.mjs').then(({installBridge}) => installBridge({
  senderFor(source) {
    for (const id of ['MIL1N-Flow', 'MIL1N-Command-Center']) {
      const s = win.get(id);
      if (s?.iframe?.contentWindow === source && s.el?.isConnected &&
          !s.minimized && s.spaceId === currentSpaceId) {
        try {
          return {id, path: s.iframe.contentWindow.location.pathname};
        } catch { return null; }
      }
    }
    return null;
  },
  targetFor: id => map.get(id),
  openTarget: p => {
    open(p);
    return win.has(p.repo) && !win.get(p.repo).minimized;
  }
})).catch(() => {});
```

`bridge.mjs` also validates the exact origin, actual sender route, strict message shape and target list *before any launch*. It limits the batch to five apps, at most four requests per ten seconds per frame, at least 750ms between accepted requests; it rejects replay of recent request IDs. It stops on the first unavailable window and returns the exact successful subset, never closing existing windows or retrying. It uses existing desktop `open(p)`; no action inside the target app is dispatched (including radio playback, file editing, vault unlocking, synchronization, AI calls, downloads).

This is not a security sandbox for hostile same-origin code; the shell already hosts trusted same-origin apps. Do not register arbitrary third-party frames or add a generic execution/data-sharing command. A new native app needs separately reviewed static sender/target entries and a new explicit user-confirmation flow.

## Client API

```js
import { openApps } from "../../app-sdk/client.mjs";
// Call only in the click handler for an explicitly reviewed and confirmed plan.
const result = await openApps(["To-Do", "Ultimate-Timer"]);
```

Never call on load, on a command preview, when loading a saved workflow or when an application is hidden. On `timeout` or `partial`, report uncertainty/subset to the user; do not loop or silently retry. Standalone UI may provide explicit links to known local application routes for the user to click.

## Tests

```sh
node --test app-sdk/sdk.test.mjs
CHROMIUM=/path/to/chromium python app-sdk/ui-smoke.py
```

The Chromium test serves a local in-memory desktop harness and both real native app entry points, verifies source registration, no automatic popup on standalone mode, confirmation gating and actual same-origin iframe postMessage. It does not call external sites or act on real devices, accounts or apps.

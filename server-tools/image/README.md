# MIL1N Image private gateway (optional)

Python 3.10+ standard-library server for explicitly confirmed image generation from the MIL1N Image Studio. **Not deployed by this repository.** It is an optional owner-managed service; no API key or gateway token belongs in Git, a web page, the browser's storage or a public server.

## Setup

The gateway binds hard-coded `127.0.0.1`, default port `8767`; it does not listen on LAN/public interfaces. Environment variables:

| Name | Purpose |
| --- | --- |
| `MIL1N_IMAGE_TOKEN` | Required independent 32–128-character high-entropy gateway bearer token. Allowed A–Z/a–z/0–9/._~- chars; cannot be an OpenAI API key. |
| `MIL1N_IMAGE_ORIGIN` | Exact allowed browser origin, default `https://mil1n.github.io`. No wildcard, path or query. HTTP permitted only for loopback development. |
| `MIL1N_IMAGE_PORT` | Optional local TCP port, default 8767 (1024–65535). |
| `OPENAI_API_KEY` | Owner-only OpenAI API key, kept in server environment. Required for actual generation. |
| `OPENAI_IMAGE_MODEL` | Owner-chosen GPT Image model ID available to their API account (e.g. select a supported model from the official docs). No default and no silent model change. |
| `MIL1N_IMAGE_DAILY_LIMIT` | Optional per-process daily UTC submission attempt ceiling, default 10 (1–100). Not a persistent billing cap. |

Example for an interactive local test (replace model ID with a compatible one available to your API account, and the origin with the actual UI origin):

```sh
cd server-tools/image
# Generate a separate token and retain it privately.
export MIL1N_IMAGE_TOKEN="$(python -c 'import secrets; print(secrets.token_urlsafe(32))')"
# Configure actual values using your private environment or service manager.
export MIL1N_IMAGE_ORIGIN='https://mil1n.github.io'
export OPENAI_IMAGE_MODEL='OWNER_SELECTED_GPT_IMAGE_MODEL'
read -rs -p 'OpenAI API key (server only): ' OPENAI_API_KEY; echo
export OPENAI_API_KEY
python gateway.py
```

The example model placeholder **must be replaced** with an available GPT Image model ID. If key/model omitted, authenticated generation returns 503; no provider request is made. Do not copy real values into the source or a public environment file. If using a service manager, keep its private environment file outside the repository with restrictive file permissions. Obtain the independent gateway token from your configuration and enter it only in the Studio's optional token field.

The full Studio URL for the local service is `http://127.0.0.1:8767/v1/generate` when the browser is on the same host. A browser on another computer cannot connect to another machine's loopback. For remote use, provide your own **private and authenticated HTTPS** access route to this loopback service, e.g. through a trusted private network and TLS proxy. Do not expose it directly to the internet or change the loopback binding. Browsers can restrict cross-origin or local-network requests from a public HTTPS page; no security policy bypass is included. The gateway deliberately does not enable private-network CORS exceptions. If a browser blocks access, use a properly configured private HTTPS route or serve the UI locally with the matching exact Origin.

## Endpoint and privacy

- Only `POST /v1/generate` + exact-origin preflight. Request needs exact `Origin`, independent constant-time bearer check and `Content-Type: application/json`.
- JSON accepts only `{"prompt":"…","size":"1024x1024","quality":"low","confirmPaid":true}`. Prompt 1–500 chars; supported sizes 1024×1024, 1536×1024, 1024×1536; quality low/medium/high. One image per paid request. The UI confirms each submission separately. Do not send sensitive information.
- Fixed upstream HTTPS URL `https://api.openai.com/v1/images/generations`. Model only from server environment, no arbitrary backend URLs, no redirects and no client-supplied secrets/model/URL. GPT Image PNG output, default/auto content moderation. Official [Create image reference](https://developers.openai.com/api/reference/resources/images/methods/generate) and [image generation guide](https://developers.openai.com/api/docs/guides/image-generation).
- Limits: 8 KiB request body, 16 MiB PNG, bounded upstream JSON, 100-second upstream I/O timeout, one generation concurrently, three submissions per minute and configurable daily process cap. Validates base64, PNG headers/dimensions, chunk CRCs and bounded pixel stream structure. Returns `image/png` or generic error JSON. Does not log requests, prompt, API responses, provider credentials or bearer. Does not cache or store images.
- Limits count attempts and reset on process restart; no cost estimation or guaranteed billing budget. Charges depend on the configured model and provider. Never use automation to submit paid generations. Canceling browser waiting cannot undo an already submitted paid request.
- Authentication and origin restrictions are defense in depth, not a public multi-tenant deployment. Use only a private owner-controlled gateway.

## Tests

```sh
cd server-tools/image
PYTHONDONTWRITEBYTECODE=1 python -m unittest -v test_gateway
```

Tests use injected mock upstream and actual loopback HTTP, no paid calls, no real provider credentials. Live provider/network setup depends on owner access and was not tested.

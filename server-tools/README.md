# MIL1N private server adapters

These are optional self-hosted services for the MIL1N OS apps. GitHub Pages serves only static HTML, CSS and JavaScript; it does not run these Python services. None of the services is automatically installed or exposed by publishing this repository.

## What runs where

| Adapter | Default private listener | Purpose |
| --- | --- | --- |
| [Sync](sync/) | `127.0.0.1:8765` | Store an explicitly uploaded encrypted package with revision checking. |
| [Monitor](monitor/) | `127.0.0.1:8766` | Read-only system metrics on the computer running the service. |
| [Image Studio](image/) | `127.0.0.1:8767` | Optional owner-configured neural image generation endpoint; requests can incur API charges. |

The browser apps are separately useful without these adapters: encrypted export/import, a clearly labeled monitor demo, and local procedural art. They never pretend that a demo is live server data or that procedural rendering is a neural network.

## Raspberry Pi deployment checklist

1. Confirm the Raspberry Pi is reachable through your authorized connection, and choose a user-owned private directory. Read each adapter's README. Do not copy real data into the repository.
2. Run the tests on the target machine. Generate a different strong random authentication token for each adapter locally. Use owner-readable environment files or a systemd credential mechanism; never add tokens, API keys, data directories, or logs to Git.
3. Start the services on loopback. Keep the existing SSH, Docker, and AI Office services intact. No service needs to accept arbitrary commands or listen publicly.
4. Configure HTTPS only through an access route you control, ideally a private authenticated network or an approved reverse proxy. Keep the upstream listeners on loopback. GitHub Pages is HTTPS; browsers may block HTTP LAN addresses, mixed content, or private network access. A public URL is not required, and port-forwarding these services is not recommended.
5. The reverse proxy must preserve the configured exact origin, authorization and request size limits, without exposing keys. Test from another authorized device. The client manually connects using its endpoint and bearer token; these credentials are held only during the app session.
6. For Sync, confirm the categories, inspect the preview and make a backup before applying imported changes. The server stores ciphertext, not the encryption password. Keep the password in a safe place; forgotten encryption passwords cannot be recovered.

Image generation using an external provider stays disabled unless the owner configures the API credentials/model on the private service and explicitly approves individual generation requests. Do not run costly API tests during setup.

**Deployment status:** repository code, local test fixtures and setup instructions only. A successful loopback test does not mean the user's Raspberry Pi is deployed or reachable. The GitHub Pages frontend remains public, but does not publish private endpoints, tokens or user data.

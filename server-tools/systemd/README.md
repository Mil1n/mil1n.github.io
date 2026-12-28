# Optional user services (Raspberry Pi / Linux)

These templates are not installed or started automatically. They run as the owner, not root, and use the adapters' loopback-only defaults. No firewall opening, public TLS endpoint, Docker privilege grant, or secrets are included.

For an adapter you have already tested:

1. Create private directories (mode 0700): `~/.local/share/mil1n-server-tools/<adapter>/`, `~/.config/mil1n-server-tools/`, and `~/.config/systemd/user/`.
2. Copy the adapter's Python files from its source directory into the corresponding private directory. Do not copy real data back into Git.
3. Create `~/.config/mil1n-server-tools/<adapter>.env` with mode 0600 and the owner-specific environment variables described in that adapter's README. Generate a different token for each adapter. Never publish this file or enter secrets into the public frontend source.
4. Copy the corresponding `mil1n-<adapter>.service` template into your user systemd directory. Run `systemctl --user daemon-reload`, then `systemctl --user start mil1n-<adapter>.service`. Check its status locally. Enable automatic start only after verifying that it behaves as intended.
5. For access from GitHub Pages, configure an owner-controlled HTTPS endpoint or private authenticated network; leave the Python listeners on loopback. Do not expose unprotected ports.

These instructions are for an authorized human installation after local tests. The sample units have not been installed on the user's actual Pi. Separate services let each one be stopped or updated without changing other existing workloads.

Configuration examples (names only; replace values in private environment files):

- Sync: `MIL1N_SYNC_TOKEN`, optionally `MIL1N_SYNC_DB` and `MIL1N_SYNC_ORIGIN`.
- Monitor: `MIL1N_MONITOR_TOKEN`, optionally `MIL1N_MONITOR_ORIGIN`, `MIL1N_MONITOR_DOCKER=1` only if you explicitly want and already have ordinary access to Docker.
- Image: `MIL1N_IMAGE_TOKEN`, `OPENAI_API_KEY`, `OPENAI_IMAGE_MODEL`, optionally `MIL1N_IMAGE_ORIGIN` and `MIL1N_IMAGE_DAILY_LIMIT`. Do not enable a paid provider before reviewing pricing and setting your budget; each accepted image request is explicitly initiated and confirmed from the UI.

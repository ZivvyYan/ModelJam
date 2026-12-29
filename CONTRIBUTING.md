# Working on ModelJam

Use Node.js 24 and npm. Windows x64 is the release target. No provider accounts are needed for tests. Keep local secrets and private transcripts outside the project.

## Quick loop

```sh
npm ci
npm test
npm run preview
```

Open the loopback address printed by the preview server. This loads the UI without the desktop provider bridge. Stop the preview with Ctrl+C. Use `npm start` to run the actual Electron desktop client. The first launch can download the pinned Electron runtime.

## Verify behavior

```sh
python -m pip install playwright==1.60.0
npm run test:ui
npm run test:desktop
```

Browser tests launch installed Microsoft Edge headlessly on Windows. On other systems install Chromium with `python -m playwright install chromium`. They use a fresh profile, blocked web requests and scripted provider responses. The Electron smoke test starts a hidden, sandboxed window with a temporary profile and simulated adapters. It checks assets, preload, IPC, key storage, message submission and the workflow diagram.

Run `python scripts/screenshots.py` with the same browser setup to refresh English and Chinese README images using the scripted book club example. Keep provider names and sample text clearly identified as fixtures. Never capture personal data for project documentation.

## Build for Windows x64

```sh
npm run build:win
npm run test:package
```

The first command builds the NSIS installer, a portable executable, a checksum manifest and an unpacked app under `dist/`. It disables publication. The second loads the actual packaged archive in the smoke test. To verify hashes on Windows, compare `Get-FileHash -Algorithm SHA256 .\dist\*.exe` against `Get-Content .\dist\SHA256SUMS.txt`.

The [manual Windows build](.github/workflows/build-windows.yml) performs the same checks and uploads only the two executables and manifest as a workflow artifact. It has read-only repository permissions. Release publication is a separate step.

## Review checklist

- Exercise a fresh profile and an existing room with messages. Preserve the user's drafts and selected account, model and reasoning level while editing settings.
- Include English and Chinese labels, keyboard controls, readable contrast and a narrow-window check. Test that the composer stays visible with both panels open.
- Keep workflow imports declarative and validate them before execution. Cover cancellation, disconnected members, bounded calls, branch outcomes and late responses.
- Provider checks must never generate a chat message. Use mocked credentials and fixtures. Keep provider secrets and unfiltered error bodies out of the renderer.
- Update the packaging allowlist for new runtime files, [connection guide](adapters/README.md) for provider behavior and [architecture notes](docs/architecture.md) for routing changes.

For sensitive reports follow [SECURITY.md](SECURITY.md).

# Security and privacy

## Report privately

Send a private report to the repository owner. Include the ModelJam version, operating system, connection type and a minimal reproduction with synthetic data. Remove keys, authorization headers, account identifiers, local paths, conversation IDs and private messages from logs or screenshots. If a credential has been exposed, revoke it at the provider.

## Privacy policy

ModelJam stores conversations on your device. It has no ModelJam cloud account or hosted conversation database. The desktop app can contact your configured providers during connection checks, even before you send a message. No provider account, API key or model is bundled with the downloads.

### Connected services

The connection you choose determines who handles the request. See the privacy policies for [OpenAI (Codex)](https://openai.com/policies/privacy-policy/), [Google (Gemini and Antigravity)](https://policies.google.com/privacy), [Anthropic (Claude)](https://www.anthropic.com/legal/privacy) and [DeepSeek](https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html). The terms for your particular account, API plan or organization may also apply. If your client or environment uses a custom gateway, review its operator's policy before connecting. [GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) applies when you visit the repository or download a release.

### Before your first message

- Startup detection checks local client availability, account status and model catalogs. A quota refresh reads available limit or balance data. These operations can contact providers without starting a chat.
- A message can include the text in the composer, text inserted from files, enabled room memory, an optional room purpose and optional recent API context. Shared notes are visible to every participant called while sharing is on. Review the audience before sending.
- Round table passes selected public replies to other participants. One named opener may invite any connected member of that room. For a private question, use **Mention only** and check the recipient.
- Workflows pass role instructions and selected upstream outputs to assigned providers. Review imported instructions before running. Role prompts and model outputs are untrusted text. Check consequential answers independently.
- A local account can keep a persistent provider conversation. Turning off memory, removing a member or stopping a run cannot recall content already delivered. A request accepted by an external service may complete after Stop.

### On this device

Rooms, preferences and shared notes are held in the Electron user profile. Treat those files and exported Markdown or JSON as sensitive plaintext. Desktop builds on Windows normally use `%APPDATA%\ModelJam`. When an earlier Conflux profile exists and the new one has no local room storage, the app reuses the earlier profile. Exit the old app before opening ModelJam. Thread mappings are stored in separate local JSON files. The portable build writes local data too.

The API key form sends a candidate to the main process and clears the form. A successful check can save the key using [Electron safeStorage](https://www.electronjs.org/docs/latest/api/safe-storage) or keep it in memory. If OS-backed encryption is unavailable, use a session-only key. A session key temporarily overrides a previously saved one. Removing the key deletes the app-managed copies. Environment variables, external provider settings, their account sessions and provider-side history are managed separately. OS encryption is not a defense against programs running with the same user privileges.

Local integrations depend on trusted client executables. Only configure paths and gateways you control. The Antigravity desktop integration uses its local service and reads the corresponding conversation database in read-only mode. Its client command can include prompt text visible to local process inspection. A provider's own agent permissions, local tools and history may differ from direct API access. Choose direct API access when you do not want to involve a local agent.

## Desktop boundary

The window loads packaged local files with sandboxing and context isolation enabled. Node integration, arbitrary navigation, pop-ups and permission requests are disabled in the renderer. The preload exposes specific actions without a decrypted-key getter. The local preview binds to loopback and serves an allowlist of UI files. It has no provider bridge.

## Windows downloads

The initial Windows executables are unsigned. See the [Code signing policy](docs/code-signing.md) for maintainer responsibilities and signing requirements. Download from the [repository release page](https://github.com/ZivvyYan/ModelJam/releases/latest) and compare the SHA-256 digest with the manifest. The checksum detects a mismatched file. It cannot establish publisher identity.

```powershell
Get-FileHash -Algorithm SHA256 .\ModelJam-0.1.0-Setup-x64.exe
Get-Content .\SHA256SUMS.txt
```

To uninstall the installed version, open **Settings → Apps → Installed apps** on Windows and uninstall ModelJam. For the portable version, close the app and remove its executable. Local profiles, exports and provider-side history can remain. Back up any rooms you want to keep before removing a profile, especially if it is shared with an earlier Conflux installation.

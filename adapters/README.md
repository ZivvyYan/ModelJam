# Connections / 模型连接

[English](../README.md) / [简体中文](../README.zh-CN.md)

**中文速查**　先在左下角打开「模型连接」，点击「自动检测」。Codex 可以使用这台电脑已登录的账号。Gemini 可以使用正在运行的 Antigravity。也可以选择 API，填写对应服务商的密钥。Claude 和 DeepSeek 需要 API 访问权限。选择右上角的成员头像，在右侧设置接入方式、模型和可用的推理强度。检测只检查连接与模型目录，不会发送测试问题。

## Configure once

The desktop app checks each provider independently at startup. Recheck after signing in or installing a client using **Connections → Detect connections**. A single working provider is enough. Choose **Mention only** for one reply. Use **Add people** in the right panel if a connected member is absent from a room.

| Member | Local account option | Direct API option |
| --- | --- | --- |
| Codex | Sign in to [Codex](https://developers.openai.com/codex/app/) with ChatGPT. Select **Account → Use this account**. The local Codex executable must be discoverable. | [OpenAI key](https://platform.openai.com/api-keys) or `OPENAI_API_KEY` |
| Gemini | Sign in to [Antigravity](https://antigravity.google/download) and keep it running. An already signed-in `agy` installation can also supply access. | [Google AI Studio key](https://aistudio.google.com/apikey) or `GEMINI_API_KEY` |
| Claude | API access is required. ModelJam can also read an explicitly configured Claude Code API environment. | [Anthropic key](https://platform.claude.com/settings/keys) or `ANTHROPIC_API_KEY` |
| DeepSeek | API access is required. | [DeepSeek key](https://platform.deepseek.com/api_keys) or `DEEPSEEK_API_KEY` |

In **Connections**, select the member, paste the appropriate key and click **Connect**. ModelJam checks the provider's catalog before replacing an existing key. Uncheck **Encrypt and remember on this device** for a session-only key. In-app keys take precedence over environment variables. **Remove key** removes the app's copy. An external environment setting or local client may still provide access.

Select a member's **Access** and **Model** in the right panel. The app keeps separate preferences for account and API access. A mention uses those selections. Refreshing the catalog preserves an explicit model choice. A retired model may need to be changed manually. When model discovery is incomplete, use **Custom model ID…** only with a model your provider supports. Some models have no adjustable reasoning level.

## What detection can establish

A reachable local service or catalog does not guarantee that a particular request will succeed. Availability, model IDs, limits and charges follow the selected account. Detecting connections can contact provider services but sends no chat prompt.

### Codex

ModelJam starts one local [Codex app-server](https://developers.openai.com/codex/app-server/) process and reuses it. The desktop UI can be closed once a compatible executable and ChatGPT sign-in are available. It uses a persistent thread per room and applies model and reasoning changes to the next turn. Workflow roles have separate thread identities. If a thread can no longer be resumed, a later turn may need a new one. Visibility in the Codex app depends on its profile and history filters.

The account ring uses the rate-limit windows reported by the server. It prefers an applicable model-specific bucket and otherwise shows the account limit. Direct API requests use the [Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create) and do not inherit ChatGPT account limits.

### Gemini through Antigravity

The Windows desktop integration uses the running local Antigravity service and reads the corresponding conversation's latest public reply. This desktop interface is version-dependent. It keeps separate conversations per room and selected model. Switching back returns to that model's conversation.

An optional installed `agy` supplies a model catalog, available effort variants and [account usage](https://antigravity.google/docs/cli/commands/usage/). Without the catalog the running desktop integration can offer the Pro, Flash and Flash Lite aliases. A signed-in `agy` can also run in [headless mode](https://antigravity.google/docs/cli/headless/) when the desktop service is absent. ModelJam does not bundle or install a provider's client. If local integration is unavailable, choose **API** for Gemini.

### Claude

An in-app key connects directly to Anthropic. Otherwise ModelJam checks the process environment, then the `env` object of `~/.claude/settings.json`. The credential and optional `ANTHROPIC_BASE_URL` come from the same configuration source. `ANTHROPIC_API_KEY` uses the API key header and `ANTHROPIC_AUTH_TOKEN` uses bearer authorization. See the [gateway guide](https://code.claude.com/docs/en/llm-gateway-connect) and [model catalog](https://platform.claude.com/docs/en/api/models/list).

A gateway may restrict catalog access. A 403 is reported as **Model list access denied**. Check the gateway policy or supply a permitted direct key. If the deployment has no catalog endpoint (404 or 405), the app can ask for an exact model ID. ModelJam does not use a Claude chat subscription as an API key.

### DeepSeek and other limits

The DeepSeek readout is the [balance returned by the API](https://api-docs.deepseek.com/api/get-user-balance/), with its original currency. Codex and Antigravity display the least remaining percentage among applicable active windows. Open the quota detail for individual windows and resets. A missing or unsupported quota is unknown. The app never estimates a percentage from context length, a token count or a currency balance.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Local client not found | Install it for the current OS user, sign in, restart ModelJam and run detection. Windows users can specify absolute executable paths with `CODEX_CLI_PATH`, `ANTIGRAVITY_AGENTAPI_EXE` or `ANTIGRAVITY_CLI_PATH`. |
| Key rejected | Check the provider, billing and model-list permissions. New keys entered in the UI are validated against the named provider's official endpoint. |
| Incorrect model after a sign-in change | Confirm the access type, refresh the member's list and choose a model present in this account. |
| A run cannot start | Check every assigned role, remove unavailable mentions and review room memory length. The unsent draft stays available. |
| No desktop connection in a browser | Use the desktop package or `npm start`. The web preview cannot read local accounts or saved keys. |

Environment names in [.env.example](../.env.example) are optional. The app reads the process environment, without an automatic dotenv loader. Never commit credentials. For legacy installations only, `GEMINI_RELAY_ROOT` opts into a pre-existing local bridge and Python 3. New installations do not need it.

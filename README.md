<div align="center">

<img src="assets/modeljam-mark.svg" width="58" alt="">

# ModelJam

**Put your AI models in one room.**

Let Codex propose, Gemini challenge, Claude compare, and DeepSeek check the disputed parts.<br>
Choose who does what, then follow the conversation or inspect the graph.

[**Download for Windows**](https://github.com/ZivvyYan/ModelJam/releases/latest)　·　[**简体中文**](README.zh-CN.md)　·　[Connections](adapters/README.md)　·　[How it works](docs/architecture.md)

<img src="docs/images/workflow-en.png" alt="ModelJam workflow editor with a proposer and skeptic working in parallel, a dispute finder, an optional verifier and a synthesizer" width="100%">

<sub>One question, four roles on the main path. A fifth call checks disagreements only when needed.</sub>

</div>

## From a question to a decision

Say your book club needs a venue. You could ask each model the same question and compare their answers. Or start with `@Codex`, let it hand the budget check to `@Gemini`, and have `@Claude` turn the decision into an invitation. All three replies stay in the same room.

| When you want to… | Choose | What happens |
| --- | --- | --- |
| Ask one person | **Mention only** | Address a model by name. The room remembers your last choice. |
| Get independent takes | **Parallel** | Connected members reply independently. Mention a subset to narrow the audience. |
| Let models follow up | **Round table** | A model can hand off a specific question. The room stops at your limit, three calls by default. |
| Run a repeatable process | **Custom workflows** | Assign roles, run independent steps together and open the run graph to inspect every result. |

<details open>
<summary><b>Watch a handoff in the room</b></summary>

<img src="docs/images/room-en.png" alt="Codex recommends a venue, Gemini checks the price per reader and Claude writes the invitation" width="100%">

<sub>Actual ModelJam interface with scripted replies and sample model names. Your catalog depends on your account. <a href="scripts/screenshots.py">Reproduce the screenshots</a>.</sub>

</details>

## Try it on Windows

**[Installer](https://github.com/ZivvyYan/ModelJam/releases/download/v0.1.0/ModelJam-0.1.0-Setup-x64.exe)**　 [Portable](https://github.com/ZivvyYan/ModelJam/releases/download/v0.1.0/ModelJam-0.1.0-Portable-x64.exe)　 [SHA-256](https://github.com/ZivvyYan/ModelJam/releases/download/v0.1.0/SHA256SUMS.txt)

Both downloads are for Windows x64. This first build is unsigned, so Windows may show a publisher warning. The portable app also saves a local profile.

1. **Open ModelJam.** It checks for an existing Codex sign-in, Gemini through Antigravity and configured API access. You can run **Connections → Detect connections** again at any time.
2. **Connect one model.** Use a signed-in account where supported or paste a provider key in **Connections**. Pick the model and available reasoning level in the members panel. [Connection guide](adapters/README.md)
3. **Start small.** Open **Compare two options**, **Plan my week** or **Polish an email**. A starter fills the draft. You decide when to send. Try **Mention only** for a single reply.

No separate ModelJam service or account is required. Change the interface language in **Settings**.

## Bring your own workflow

Open the graph icon beside the mode selector. Click a role to edit its instructions or drag between roles to swap members. One connected model can take several roles. The editor shows the call range before you send.

| Template | Try this | Download a recipe |
| --- | --- | --- |
| **Plan & review** | Turn a rough email into a clear request. Skip rewriting if the reviewer approves. | [Polish an email](examples/email-polish.json) |
| **Divide & combine** | Make a weekly schedule while a second role checks for conflicts. | [Plan a week](examples/weekly-plan.json) |
| **Resolve disputes** | Compare two options and check only the claims that could change the decision. | [Make a decision](examples/decision-brief.json) |
| **Compare & refine** | Ask for two ways to teach a concept, then combine the best parts. | [Teach by example](examples/learn-by-example.json) |

Save a recipe's raw JSON, click **Import**, review its instructions and assignments, then choose **Use workflow**. Or select **Build your own** to arrange 2–8 roles, up to three side by side. **View run graph** shows outputs, skipped branches and failures.

## What stays on your computer

- **Rooms and preferences** live in the desktop profile. Unsent drafts stay in memory while the app is open. Search a room, attach text files or export a Markdown transcript. Workflow JSON contains the role definitions and instructions.
- **Room memory** is selective. Share a note, pause it or keep it local. Suggested notes require your approval. Starter notes begin unshared.
- **Connections** send your prompt, attachments and enabled context to the selected providers. Handoffs and workflows can pass prior replies between providers. Account conversations may also persist in their own apps.
- **Costs** come from your providers. Each role or handoff can consume quota. Stopping cancels pending work where possible. A remote service may still finish a request it already received.

Read [data handling and security](SECURITY.md) before sharing sensitive material. ModelJam is independent of the [model providers](assets/brands/ATTRIBUTION.md).

## Run from source

Use Node.js 24 and npm. The packaged Windows app needs neither.

```sh
git clone https://github.com/ZivvyYan/ModelJam.git
cd ModelJam
npm ci
npm start
```

`npm test` runs offline tests. `npm run preview` serves a local web preview with desktop connections disabled. For UI tests, packaging and a smoke test of the built app, see [Contributing](CONTRIBUTING.md).

[Architecture and research](docs/architecture.md)　·　[Connection troubleshooting](adapters/README.md)　·　[MIT license](LICENSE)

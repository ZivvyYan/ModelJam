<p align="center">
  <picture><source media="(max-width: 700px)" srcset="docs/images/cover-en-compact.jpg"><img src="docs/images/cover-en.jpg" width="100%" alt="ModelJam brings Codex, Gemini, Claude and DeepSeek into one room."></picture>
</p>

<p align="center">
  <strong>Give each model a role. Watch them solve a problem together.</strong>
</p>

<p align="center">
  <a href="https://github.com/ZivvyYan/ModelJam/releases/download/v0.1.0/ModelJam-0.1.0-Setup-x64.exe"><img src="docs/images/download-en.svg" width="250" alt="Download ModelJam for Windows x64"></a>
</p>

<p align="center">
  <a href="README.zh-CN.md"><strong>简体中文</strong></a>　<a href="#quick-start">Quick start</a>　<a href="#workflow-library">Workflows</a>　<a href="adapters/README.md">Models</a>
</p>

## When does one more guest change the answer?

A workshop has 15–18 guests. Room A costs $180 flat. Room B costs $11 per person. **Which room wins?**

<picture><source media="(max-width: 700px) and (prefers-reduced-motion: reduce)" srcset="docs/images/result-en-compact.png"><source media="(max-width: 700px)" srcset="docs/images/run-en-compact.gif"><source media="(prefers-reduced-motion: reduce)" srcset="docs/images/result-en.png"><img src="docs/images/run-en.gif" width="100%" alt="The actual workflow editor and run graph show two competing answers, a check at 16 and 17 attendees, and the final booking recommendation."></picture>

Codex assumes all 18 people will come. Gemini checks what happens if only 15 show up. Claude spots the different assumptions, and DeepSeek checks where the price flips. **At 16 guests, B saves $4. At 17, A saves $7.** Now you know which number to confirm before booking.

[Final answer](docs/images/result-en.png)　 [Editor](docs/images/workflow-en.png)　 [Workflow JSON](examples/decision-brief.json)

The [demo and screenshots](docs/design/README.md) show the actual app with scripted replies, sample models and example quotas. Playback speed is illustrative.

## Quick start

**[Windows x64](https://github.com/ZivvyYan/ModelJam/releases/latest)**　[Installer](https://github.com/ZivvyYan/ModelJam/releases/download/v0.1.0/ModelJam-0.1.0-Setup-x64.exe)　[Portable](https://github.com/ZivvyYan/ModelJam/releases/download/v0.1.0/ModelJam-0.1.0-Portable-x64.exe)　[SHA-256](https://github.com/ZivvyYan/ModelJam/releases/download/v0.1.0/SHA256SUMS.txt)

[Code signing policy](docs/code-signing.md)　[Privacy policy](SECURITY.md#privacy-policy)

1. **Open ModelJam.** It checks for existing connections. After signing in to Codex or opening a signed-in Antigravity session for Gemini, choose **Connections → Detect connections**. Claude and DeepSeek require API access. [Connection guide](adapters/README.md)
2. **Pick a member.** Click the avatars at the top right to choose access, model and supported reasoning level. One connected model is enough. It can play several roles.
3. **Try a question.** Choose **Compare two options**, **Plan my week** or **Polish an email** to fill a draft. Edit before sending. For a single reply, select **Mention only** and name one member.

No ModelJam account is required. Switch between English and Chinese in **Settings**. The first build is unsigned, so Windows may show a publisher warning. Both versions save a local profile.

## Workflow library

**Select any diagram to open its JSON recipe.** Stacked roles work in parallel. A dashed path skips a call when the reviewer approves or the two sides agree.

<a href="examples/email-polish.json"><picture><source media="(max-width: 700px)" srcset="docs/images/flow-review-en-compact.svg"><img src="docs/images/flow-review-en.svg" width="100%" alt="Plan and review an email in 3–4 calls. Codex plans, Gemini drafts, Claude reviews and Gemini revises only if requested."></picture></a>

<a href="examples/weekly-plan.json"><picture><source media="(max-width: 700px)" srcset="docs/images/flow-team-en-compact.svg"><img src="docs/images/flow-team-en.svg" width="100%" alt="Divide and combine a weekly plan in 4 calls. Codex plans, Gemini schedules and Claude checks conflicts in parallel, then Codex combines their work."></picture></a>

<a href="examples/decision-brief.json"><picture><source media="(max-width: 700px)" srcset="docs/images/flow-debate-en-compact.svg"><img src="docs/images/flow-debate-en.svg" width="100%" alt="Resolve disputes in 4–5 calls. Codex proposes and Gemini challenges. Claude compares the two. DeepSeek checks disputed claims if needed before Codex decides."></picture></a>

<a href="examples/learn-by-example.json"><picture><source media="(max-width: 700px)" srcset="docs/images/flow-evolve-en-compact.svg"><img src="docs/images/flow-evolve-en.svg" width="100%" alt="Compare and refine in 4 calls. Codex and Gemini give different examples. Claude judges them without author labels. DeepSeek writes the lesson."></picture></a>

Save the raw JSON. Open the graph icon by the mode selector, choose **Import**, check the instructions and drag roles to swap members. Select **Use workflow**. Calls start when you send a message.

<details>
<summary><b>Try a prompt with each workflow</b></summary>

| Recipe | A prompt to copy |
| --- | --- |
| [Polish an email](examples/email-polish.json) | Turn “Still waiting for those files. Send them ASAP” into a short, polite email asking for the files by 3 pm Thursday. |
| [Plan a week](examples/weekly-plan.json) | I have two hours each weekday except Wednesday. I need five hours for a report and two to rehearse by Friday. How should I schedule them with time to spare? |
| [Make a decision](examples/decision-brief.json) | Our workshop will have 15–18 guests. Room A costs $180 flat and B costs $11 per person. When does the choice change? |
| [Teach a concept](examples/learn-by-example.json) | Explain mean and median to a middle school student with everyday examples. Include a self-check question and its answer. |

</details>

<details>
<summary><b>Design a workflow from scratch</b></summary>

Choose **Build your own**. Assign 2–8 roles with up to three running side by side. Click a role to edit its instructions. The editor shows the range of calls before you send. **View run graph** lets you inspect replies, skipped branches and failures.

<img src="docs/images/workflow-en.png" alt="The workflow editor shows templates on the left, stages and branches in the center, and editable roles on the right" width="100%">

Exported JSON includes the roles, instructions and assignments. Check your instructions for sensitive information before sharing. [How the graphs work](docs/architecture.md#four-starting-graphs)

</details>

## In the room

- **Mention only** sends the question to the members you name. The room remembers your last choice.
- **Parallel** asks connected members for independent answers. Mention a subset to narrow the audience.
- **Round table** lets one member ask another a specific question. The default limit is three calls per turn. You can change it in room settings.
- **Custom workflows** let you assign roles and decide which earlier answers each role sees.

<details>
<summary><b>Why did Claude reply when I only mentioned Codex?</b></summary>

You ask `@Codex` for a release note. It asks `@Gemini` to check a limitation, then Gemini asks `@Claude` to write the final line. Only a separate last line with a recipient and a question starts a handoff.

<p align="center">
  <picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/images/handoff-en.png"><img src="docs/images/handoff-en.gif" width="520" alt="Codex calls Gemini, who asks Claude to summarize the draft retention rule"></picture>
</p>

[Static transcript](docs/images/handoff-en.png)　[Another example with a book club](docs/images/room-en.png)

</details>

### Member settings and room memory

<p align="center">
  <img src="docs/images/member-en.png" alt="Codex uses a signed-in account, a selected model and high reasoning effort alongside a sample quota" width="378">
  <img src="docs/images/memory-en.png" alt="Venue and budget are shared. A reminder to confirm the booking stays local." width="378">
</p>

Set Codex to high reasoning for the next turn. Share the venue requirements and budget while keeping the booking reminder local. If a model suggests a note, you decide whether to save it.

Search a room, attach text files or export the conversation as Markdown. Each room keeps its unsent draft until the app closes.

## Where does a message go?

<picture><source media="(max-width: 700px)" srcset="docs/images/architecture-en-compact.svg"><img src="docs/images/architecture-en.svg" width="100%" alt="ModelJam selects members and schedules calls locally. It connects via the Codex or Antigravity account on this PC, or a provider API. Replies return to room history."></picture>

- **On this device**, ModelJam stores room history, notes and preferences. Starter notes are private by default. You can pause sharing for a whole room.
- **Your chosen providers** receive the question, attached text and enabled context. Round tables and workflows can pass earlier replies between providers. Account conversations may also persist in their own apps.
- **Each call can use quota.** Stopping cancels pending work where possible. A service may finish a request it has already received.

[Privacy](SECURITY.md)　 [Architecture](docs/architecture.md)　 [Research](docs/architecture.md#design-references)

## Run from source

Use Node.js 24 and npm for development. The packaged Windows app bundles what it needs.

```sh
git clone https://github.com/ZivvyYan/ModelJam.git
cd ModelJam
npm ci
npm start
```

`npm test` runs offline tests. `npm run preview` serves a local web preview with desktop connections disabled. See the [contributing guide](CONTRIBUTING.md) for UI checks and Windows packaging.

ModelJam is an independent project under the [MIT license](LICENSE). Provider marks belong to their [respective owners](assets/brands/ATTRIBUTION.md).

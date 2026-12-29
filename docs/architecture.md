# How a turn runs

[English](../README.md) / [简体中文](../README.zh-CN.md) / [Provider setup](../adapters/README.md)

ModelJam is a Windows desktop client. The renderer plans conversations locally. The main process talks to the providers selected for a room. A single question can incur several separate provider calls.

<picture><source media="(max-width: 700px)" srcset="images/architecture-en-compact.svg"><img src="images/architecture-en.svg" width="100%" alt="The local controller schedules members, talks to the selected account or provider API, then returns public replies to the room"></picture>

<details>
<summary><b>Follow a message through the four routing modes</b></summary>

```mermaid
flowchart LR
  Q[Question] --> R{Room mode}
  R -->|Mention| M[Named members]
  R -->|Parallel| P[Independent answers]
  R -->|Round table| T[One speaker at a time]
  R -->|Workflow| W[Assigned stages]
  M & P & T & W --> B[Provider bridge]
  B --> C[Codex]
  B --> G[Gemini]
  B --> A[Claude]
  B --> D[DeepSeek]
```

</details>

## What gets sent

A run captures the selected member, model, connection type and supported reasoning level. Changing a dropdown during the run applies to later messages. Every invocation gets an independent cancellation ID. A removed member cannot receive a later handoff. Other rooms can continue working.

| Mode | Audience and context | Stop condition |
| --- | --- | --- |
| Mention only | Named members, or the previous mention for a follow-up. An explicit unavailable member blocks the send. | One reply per target. |
| Parallel | The connected members of the room, narrowed by explicit mentions. Sibling answers are independent within this turn. | All selected calls finish, fail or stop. |
| Round table | One named opener can invite another connected member. Naming several limits the audience to the group. The next speaker sees up to two recent public replies from the current run, each bounded to 3,000 characters. | No further speaker, a repeated directed handoff, failure, stop or the configured ceiling of 2–8 calls. Default 3. |
| Workflow | Each role gets the question, its own instructions, enabled room notes and results from earlier stages according to its input setting. | A final result, a branch decision, missing member, failed stage or stop. |

A round-table handoff needs a separate last line such as `@Gemini: Can you check the total cost?`. An ordinary name in prose or a code example cannot start a second call. The controller validates the recipient against the current room. Workflow outputs cannot invite additional members.

The room purpose and recent API context are opt-in. With recent context enabled, an ordinary API turn can include up to three previous successful exchanges with the same provider in that room, bounded to 1,200 characters of question and 1,800 of answer per exchange. Workflow results are excluded from that history. Account threads have their own independent history. See [connection behavior](../adapters/README.md).

## Four starting graphs

| Pattern | Built-in path | Calls |
| --- | --- | --- |
| Plan & review | Planner → author → critic → optional editor. A passing review returns the draft. | 3–4 |
| Divide & combine | Planner → analyst and auditor in parallel → synthesizer. | 4 |
| Resolve disputes | Proposer and skeptic in parallel → dispute finder → optional verifier → synthesizer. | 4–5 |
| Compare & refine | Two independent proposals → judge → refiner. The judge receives candidate numbers without author labels. | 4 |

The graph is a sequence of stages. Roles inside a stage run concurrently. Each stage waits for every required predecessor. Authors can request just the previous completed stage or all prior results. The editor allows 2–8 roles in total and at most three per stage. The call count covers ModelJam invocations. Provider-internal operations and token consumption vary.

Only the expected reviewing role can skip a branch. A standalone `[[review:pass]]` keeps the preceding draft. A standalone `[[dispute:none]]` skips verification. The parser checks the end of the reply and ignores markers inside code. An absent or ambiguous verdict keeps the more careful path. When verification is needed in the default dispute graph, it receives the dispute finder's summary. The synthesizer sees both viewpoints. A verifier is another model with the same constraints on source access. Its output still needs human judgment.

The run graph keeps the role assignments and public results of that turn, including skipped and failed stages. Later edits do not rewrite it. A failed stage stops downstream work and preserves completed peer outputs. The controller ignores replies delivered after cancellation.

## Memory and portability

Room notes are local until shared. The room-wide switch pauses inclusion without deleting notes. A model can suggest a note in Round table. A candidate stays pending until approved. A round-trip through an exported workflow carries roles, instructions and assignments. It omits account settings, room messages, stored keys and memory. Anyone can put private text in a custom instruction, so review it before sharing.

The import format is `modeljam/workflow-v1`. See the [four complete examples](../examples). An import is validated as data and opened in the editor for review. The user must assign available members and send a message to execute it.

## Design references

These are inspirations for the built-in graphs. Each template uses a small user-editable call budget. ModelJam has not been benchmarked against these research systems.

- **Review.** The [evaluator and optimizer pattern](https://www.anthropic.com/research/building-effective-agents) motivates separating the author from the reviewer. The desktop template allows a single revision.
- **Decomposition.** [Anthropic’s multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) and [DHCG](https://arxiv.org/abs/2610.07835) motivate a planning step before independent workers. Here the user determines the available workers and graph.
- **Disagreement.** [GCL-MAD](https://arxiv.org/abs/2612.41017) studies localizing disagreements. The template asks a separate role to identify disputed points before deciding whether to spend another call.
- **Selection.** The proposal, ranking and improvement cycle in [Google’s AI co-scientist](https://research.google/blog/accelerating-scientific-breakthroughs-with-an-ai-co-scientist/) inspired Compare & refine. The desktop graph performs one comparison and one refinement.

For a simple request, choose Mention only. [Towards a Science of Scaling Agent Systems](https://arxiv.org/abs/2512.08296) examines how task structure and coordination affect performance. Adding participants can cost time and quota without improving the answer.

## Source map

| Change | Start here |
| --- | --- |
| Room lifecycle, drafts, settings, translated starters | [app.js](../app.js), [starters.js](../starters.js), [i18n.js](../i18n.js) |
| Handoffs, questions, context, cancellation | [collaboration.js](../collaboration.js), [discussion.js](../discussion.js) |
| Templates, validation and graph display | [workflow.js](../workflow.js), [workflow-editor.js](../workflow-editor.js) |
| Notes, search, text attachments, Markdown export | [room-memory.js](../room-memory.js), [workspace-tools.js](../workspace-tools.js) |
| Connection discovery and quota display | [connections.js](../connections.js), [quota-ui.js](../quota-ui.js), [adapters](../adapters) |
| Window sizing, sandbox, local secrets | [electron/main.cjs](../electron/main.cjs), [electron/preload.cjs](../electron/preload.cjs), [electron/provider-keys.cjs](../electron/provider-keys.cjs) |

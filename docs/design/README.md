# How the homepage is made

[English homepage](../../README.md)　[中文主页](../../README.zh-CN.md)　[Architecture](../architecture.md)

The two demos run the same [renderer](../../index.html) and [workflow controller](../../workflow.js) as the desktop app. A test bridge supplies scripted responses, sample model names and a sample quota. It never uses a personal profile, a provider account or a paid call. Timings are for reading the example.

| Asset | What it shows | Source |
| --- | --- | --- |
| [Workshop](../images/run-en.gif) / [订场地](../images/run-zh.gif) | Two parallel proposals, a disagreement, verification and a final answer. The compact version focuses on one role at a time. | [record.cjs](record.cjs) |
| [Handoff](../images/handoff-en.gif) / [圆桌接力](../images/handoff-zh.gif) | Codex asks Gemini to check a detail and Gemini asks Claude for a release note. | [record.cjs](record.cjs) |
| [Member](../images/member-en.png) / [Memory](../images/memory-en.png) | A model and its reasoning setting, two shared notes and a local reminder. | [record.cjs](record.cjs) |
| [Room](../images/room-en.png) / [Editor](../images/workflow-en.png) | A full book club chat and the template editor. | [screenshots.py](../../scripts/screenshots.py) |
| [Workflow maps](../../examples) / [Connections](../images/architecture-en.svg) | Recipe stages, member assignments and call counts come from the checked-in JSON and the app's planner. The architecture diagram summarizes the connection paths. | [flows.cjs](flows.cjs) |
| [Cover](../images/cover-en.jpg) / [封面](../images/cover-zh.jpg) | The app mark, provider marks and localized type laid over the paper illustration. | [cover.cjs](cover.cjs) |

The main page uses relative assets. Small screens get a compact layout. Devices requesting reduced motion get a still frame. The same static frames are linked below each demo.

## Rebuild the assets

Run from the project root. The workflow and architecture diagrams need only Node.js 24.

```sh
node docs/design/flows.cjs
```

Use PowerShell on Windows with Edge installed for the cover and recordings. Install the optional tools in an ignored folder so the app's dependencies stay unchanged.

```powershell
npm install --prefix .tmp-homepage --save-exact --ignore-scripts --no-fund --no-audit `
  playwright-core@1.60.0 gifenc@1.0.3 pngjs@7.0.0 `
  '@fontsource-variable/manrope@6.0.0' '@fontsource-variable/space-grotesk@6.0.1'
$env:NODE_PATH = (Resolve-Path .\.tmp-homepage\node_modules).Path
node docs/design/cover.cjs
node docs/design/record.cjs
npm test
```

For the original room and editor stills, install the [UI test prerequisites](../../CONTRIBUTING.md) and run `python scripts/screenshots.py`. Font rasterization and rendered timestamps can differ by system.

## Artwork and credits

The original [paper illustration](paper.png) was created with the built-in OpenAI `image_gen` tool. The illustration is a generated brand concept. All application screenshots come from the actual interface. [Provider marks](../../assets/brands/ATTRIBUTION.md) retain their original colors. The cover uses Space Grotesk and Manrope.

封面底图是使用内置 `image_gen` 制作的生成式设计稿，用于项目品牌展示。它不作为实验数据或研究证据，项目不涉及期刊投稿。界面截图和动图来自实际应用，使用离线演示数据。

<details>
<summary><b>Original illustration prompt / 原始提示词</b></summary>

```text
Use case: stylized-concept
Asset type: extra-wide art-directed masthead illustration for an open source desktop app where four AI models talk to each other. This is a premium brand graphic, no text at all.
Make a wide panoramic 3:1 landscape composition, 2304 x 768 if possible. The entire background is clean pale warm ivory paper with a subtle tactile grain, a nearly uniform surface to every edge, especially the left. The left 51 percent must be completely empty warm ivory negative space for live typography I will lay over it separately. All art is in the RIGHT half, centered around 75% of the width.
The subject is an exceptionally crafted, richly colored physical paper sculpture of four speech balloons weaving together into one conversation. Hand-cut, vividly dyed layers of thick archival paper, combining the precision of Swiss graphic design with the playfulness of a contemporary Japanese editorial illustration. A breezy diagonally ascending composition. Each speech bubble is an elegant chunky rounded oblong with a distinct small pointed tail going in a different direction. Think interlocking, curving sculptural paper ribbons cut in the outline of speech balloons, broad bands with big open centers. One electric ultramarine blue, one poppy vermilion orange, one saturated turquoise green, and one golden marigold yellow. The four separate paper speech bubble loops pass alternately over and under one another in a staggered lively cluster. Their generous open centers reveal the cream paper behind. Keep a strong, legible silhouette and one unmistakable visual focus. Slight perspective and depth from the tabletop. Directional, glancing soft studio light from upper left, subtle fine fibers and thin paper edge layers, cast shadows onto each other and onto the ivory. Rich true pigments, crisp geometry. The cluster occupies almost the full height but every silhouette is comfortably inside the right half with breathing room. A premium museum design shop print.
Absolutely no lettering, no brand marks, no words, no dots, no typing symbols, no faces, no robots, no UI, no stars, no decorative confetti, no extra floating elements, no plastic or glossy surfaces, no gradient neon. A clean text-safe LEFT half is essential.
```

</details>

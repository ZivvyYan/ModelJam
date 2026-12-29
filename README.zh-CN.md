<p align="center">
  <picture><source media="(max-width: 700px)" srcset="docs/images/cover-zh-compact.jpg"><img src="docs/images/cover-zh.jpg" width="100%" alt="ModelJam，让不同模型坐到同一桌。支持 Codex、Gemini、Claude 与 DeepSeek。"></picture>
</p>

<p align="center">
  <strong>给每个模型分工，看它们如何协作。</strong>
</p>

<p align="center">
  <a href="https://github.com/ZivvyYan/ModelJam/releases/download/v0.1.0/ModelJam-0.1.0-Setup-x64.exe"><img src="docs/images/download-zh.svg" width="218" alt="下载 Windows x64 安装版"></a>
</p>

<p align="center">
  <a href="README.md"><strong>English</strong></a>　<a href="#快速开始">快速开始</a>　<a href="#工作流示例">工作流</a>　<a href="adapters/README.md">模型连接</a>
</p>

## 为什么多来一个人就该换场地？

周末活动有 15 到 18 人参加。A 厅包场 180 元，B 厅每人 11 元。**订哪间？**

<picture><source media="(max-width: 700px) and (prefers-reduced-motion: reduce)" srcset="docs/images/result-zh-compact.png"><source media="(max-width: 700px)" srcset="docs/images/run-zh-compact.gif"><source media="(prefers-reduced-motion: reduce)" srcset="docs/images/result-zh.png"><img src="docs/images/run-zh.gif" width="100%" alt="从架构编辑器到执行图，两个方案并行提出，核查 16 人和 17 人的费用后给出订场建议。"></picture>

Codex 按 18 人算，推荐包场。Gemini 按 15 人算，建议按人付费。Claude 找出两边假设的差异，DeepSeek 核对临界点。**16 人时 B 厅省 4 元，17 人时 A 厅省 7 元。** 现在只需确认到场人数。

[静态结果](docs/images/result-zh.png)　[架构编辑器](docs/images/workflow-zh.png)　[工作流 JSON](examples/decision-brief.json)

页面中的截图和动图来自实际应用。回复、模型名称和额度是离线演示数据，播放速度不代表服务响应时间。[演示制作方法](docs/design/README.md)

## 快速开始

**[Windows x64](https://github.com/ZivvyYan/ModelJam/releases/latest)**　[安装版](https://github.com/ZivvyYan/ModelJam/releases/download/v0.1.0/ModelJam-0.1.0-Setup-x64.exe)　[便携版](https://github.com/ZivvyYan/ModelJam/releases/download/v0.1.0/ModelJam-0.1.0-Portable-x64.exe)　[校验值](https://github.com/ZivvyYan/ModelJam/releases/download/v0.1.0/SHA256SUMS.txt)

[代码签名政策（Code signing policy）](docs/code-signing.md)　[隐私政策](SECURITY.md#privacy-policy)

1. **打开 ModelJam。** 启动时会自动检测连接。登录 Codex 或打开已登录的 Antigravity 后，可以点「模型连接 → 自动检测」刷新。Claude 和 DeepSeek 需要填入各自的 API 密钥。[查看接入方式](adapters/README.md)
2. **选一个成员。** 点右上角的头像，选择接入方式、具体模型和支持的推理强度。只连一个模型也能用，它可以担任多个角色。
3. **试发一条消息。** 点「比较两个方案」「一周计划」或「润色邮件」填入草稿，改好再发送。想先看一次回复，选择「仅限 @ 的模型」并点名一位成员。

无需注册 ModelJam 账号，可在「设置」里切换中英文。首版未做代码签名，Windows 可能提示发布者未知。便携版也会在本机保存用户数据。

## 工作流示例

**点击任意一张图，打开可导入的 JSON。** 同一列的模型并行工作。走虚线路径时，会省去一次调用。

<a href="examples/email-polish.json"><picture><source media="(max-width: 700px)" srcset="docs/images/flow-review-zh-compact.svg"><img src="docs/images/flow-review-zh.svg" width="100%" alt="规划与反思，调用 3 至 4 次。Codex 规划，Gemini 起草，Claude 评审。通过则保留原稿，否则交给 Gemini 修订。"></picture></a>

<a href="examples/weekly-plan.json"><picture><source media="(max-width: 700px)" srcset="docs/images/flow-team-zh-compact.svg"><img src="docs/images/flow-team-zh.svg" width="100%" alt="并行分工，调用 4 次。Codex 规划，Gemini 排日程的同时由 Claude 检查冲突，最后 Codex 汇总。"></picture></a>

<a href="examples/decision-brief.json"><picture><source media="(max-width: 700px)" srcset="docs/images/flow-debate-zh-compact.svg"><img src="docs/images/flow-debate-zh.svg" width="100%" alt="分歧核查，调用 4 至 5 次。Codex 提案，Gemini 质疑，Claude 找分歧。只在有分歧时调用 DeepSeek 核查，最后由 Codex 给出结论。"></picture></a>

<a href="examples/learn-by-example.json"><picture><source media="(max-width: 700px)" srcset="docs/images/flow-evolve-zh-compact.svg"><img src="docs/images/flow-evolve-zh.svg" width="100%" alt="方案竞选，调用 4 次。Codex 举例，Gemini 提供对照。Claude 在不知道作者的情况下评审，最后由 DeepSeek 改进讲解。"></picture></a>

在输入框旁打开流程图，选择「导入」并载入下载的原始 JSON。检查每个角色的指令，拖动角色交换成员，再点「使用此架构」。导入本身不会调用模型。

<details>
<summary><b>给这四个工作流各试一道题</b></summary>

| 示例文件 | 可以直接发给模型的问题 |
| --- | --- |
| [润色邮件](examples/email-polish.json) | 帮我把“上次说的材料还没收到，麻烦尽快发”改成一封简短、礼貌的邮件。希望周四下午 3 点前收到。 |
| [安排一周](examples/weekly-plan.json) | 周一到周五每天有 2 小时，周三除外。周五前要完成 5 小时的报告和 2 小时的演练。怎么安排才留有余地？ |
| [比较方案](examples/decision-brief.json) | 15 到 18 人参加活动。A 厅包场 180 元，B 厅每人 11 元。人数变化会影响选择吗？ |
| [讲解概念](examples/learn-by-example.json) | 用生活里的例子给初中生讲清楚平均数和中位数，再出一道带答案的自测题。 |

</details>

<details>
<summary><b>从头搭建自己的架构</b></summary>

在编辑器里选「从头搭建」。一个工作流可以安排 2 至 8 个角色，每阶段最多 3 个角色并行。点角色可以改职责，发送前可看到预计调用次数。运行后点「查看执行图」，逐步查看输出、跳过的分支或出错的位置。

<img src="docs/images/workflow-zh.png" alt="编辑器左侧选择模板，中间安排阶段和分支，右侧修改角色与指令" width="100%">

导出的 JSON 包含职责、指令和成员分配。分享前请检查自定义指令中的私人信息。[工作流格式与设计依据](docs/architecture.md#four-starting-graphs)

</details>

## 在同一个房间里协作

- **仅限 @ 的模型**。点名提问，追问时可以沿用上次的选择。
- **全部并行**。已连接的成员各自回答。用 @ 可以只听其中几位的意见。
- **圆桌讨论**。成员可以互相提问。每轮默认最多调用 3 次，可在房间设置中调整。
- **自定义多智能体架构**。为每个角色安排任务，指定它能看到哪些前序回答。

<details>
<summary><b>看一次圆桌接力，只点名 Codex，为什么 Claude 也回答了？</b></summary>

你只点名了 `@Codex`。它请 `@Gemini` 检查草稿保存的限制，Gemini 又请 `@Claude` 写一句更新说明。普通正文里提到某个名字不会触发接力。要发起下一次调用，模型需要在回复末尾单独一行点名并提出问题。

<p align="center">
  <picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/images/handoff-zh.png"><img src="docs/images/handoff-zh.gif" width="520" alt="Codex 点名 Gemini，Gemini 请 Claude 把草稿的保存规则写成一句话"></picture>
</p>

[查看静态对话](docs/images/handoff-zh.png)　[另一个例子，策划读书会](docs/images/room-zh.png)

</details>

### 分别设置成员和共享记忆

<p align="center">
  <img src="docs/images/member-zh.png" alt="Codex 通过账号接入，已选择模型和高推理强度，旁边显示演示额度" width="378">
  <img src="docs/images/memory-zh.png" alt="共享场地要求与预算，将确认时间的备忘留在本机" width="378">
</p>

把 Codex 设为高推理强度，下一轮就会生效。场地要求和预算可以共享，订场提醒可以只留在本机。模型提出的记忆建议需要你确认。

房间支持搜索、插入文本文件和导出 Markdown 聊天记录。切换房间会保留各自的草稿，关闭应用后清空未发送的内容。

## 一条消息去了哪里？

<picture><source media="(max-width: 700px)" srcset="docs/images/architecture-zh-compact.svg"><img src="docs/images/architecture-zh.svg" width="100%" alt="ModelJam 在本机选择成员、安排调用，通过 Codex 或 Antigravity 的账号或服务商 API 发送请求，回复和执行图保存在本机。"></picture>

- **保存在本机**的有房间记录、记忆和偏好。示例记忆默认关闭，可以暂停整个房间的共享。
- **发给所选服务商**的内容可能包含问题、附加文本和已启用的上下文。圆桌和工作流可以把前一步的回答传给下一位。账号模式下，服务商也可能保留会话。
- **每次调用都可能消耗额度。** 停止后会取消后续安排，远端已经接收的请求仍可能执行完毕。

[数据与安全](SECURITY.md)　 [架构详解](docs/architecture.md)　 [设计依据](docs/architecture.md#design-references)

## 从源码运行

开发环境使用 Node.js 24 和 npm。下载桌面版无需安装这些工具。

```sh
git clone https://github.com/ZivvyYan/ModelJam.git
cd ModelJam
npm ci
npm start
```

`npm test` 运行离线测试。`npm run preview` 提供本地界面预览，预览中不启用桌面连接。界面测试和打包步骤见[开发指南](CONTRIBUTING.md)。

ModelJam 是独立项目，使用 [MIT 许可](LICENSE)。各模型标志归[相应权利人](assets/brands/ATTRIBUTION.md)所有。

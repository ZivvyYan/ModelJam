<div align="center">

<img src="assets/modeljam-mark.svg" width="58" alt="">

# ModelJam

**让不同模型坐到同一桌。**

让 Codex 提方案，Gemini 找漏洞，Claude 梳理分歧，DeepSeek 只核查有争议的部分。<br>
你来安排谁负责哪一步，在群聊里看结论，在执行图里看每一步的回答。

[**下载 Windows 版**](https://github.com/ZivvyYan/ModelJam/releases/latest)　·　[**English**](README.md)　·　[连接指南](adapters/README.md)　·　[工作原理](docs/architecture.md)

<img src="docs/images/workflow-zh.png" alt="分歧核查架构，提案者与质疑者并行回答，分歧分析员决定是否交给核查员，再由汇总者给出结论" width="100%">

<sub>两方意见一致时调用 4 次，出现分歧才增加第 5 次核查。</sub>

</div>

## 一条消息，四种聊法

比如你要给 18 人的读书会选场地。可以先听听各家的独立建议，也可以让 `@Codex` 选场地，接着请 `@Gemini` 算人均费用，最后由 `@Claude` 写一条可以直接发到群里的通知。

| 想做什么 | 选择 | 接下来会怎样 |
| --- | --- | --- |
| 只问一个模型 | **仅限 @ 的模型** | 点名提问，下一次默认沿用上次的对象。 |
| 看几种独立意见 | **全部并行** | 已连接的成员各自回答。只想问其中几个，可以直接 @ 它们。 |
| 让模型互相追问 | **圆桌讨论** | 模型用一条具体的问题把话题交给下一位。默认最多调用 3 次，可在房间设置里调整。 |
| 让一组角色按步骤协作 | **自定义多智能体架构** | 指定谁负责规划、撰写、反思和汇总。可以并行，也可以按上一步的结论跳过某个环节。 |

<details open>
<summary><b>看看读书会的讨论过程</b></summary>

<img src="docs/images/room-zh.png" alt="三位模型在同一个房间接力，选出图书馆、算出人均费用并写好群通知" width="100%">

<sub>截图来自实际界面，回复和模型名称使用演示数据。实际可选模型取决于你的账号权限。<a href="scripts/screenshots.py">查看截图脚本</a></sub>

</details>

## 在 Windows 上开始

**[安装版](https://github.com/ZivvyYan/ModelJam/releases/download/v0.1.0/ModelJam-0.1.0-Setup-x64.exe)**　 [便携版](https://github.com/ZivvyYan/ModelJam/releases/download/v0.1.0/ModelJam-0.1.0-Portable-x64.exe)　 [校验值](https://github.com/ZivvyYan/ModelJam/releases/download/v0.1.0/SHA256SUMS.txt)

两个版本都适用于 Windows x64。首版未做代码签名，Windows 可能提示发布者未知。便携版也会在本机保留用户数据。

1. **打开 ModelJam。** 启动时会检测已登录的 Codex、Antigravity 里的 Gemini 以及已配置的 API。也可以随时点「模型连接 → 自动检测」。
2. **先连一个模型。** 支持本机账号的服务可以直接选择账号。其他服务在「模型连接」中填写对应的 API 密钥。打开右侧成员栏，就能选模型和它支持的推理强度。[查看各家接入方式](adapters/README.md)
3. **挑一个日常问题。** 试试「比较两个方案」「一周计划」或「润色邮件」。点击示例只会填入草稿，确认后再发送。想先试一次，可以选择「仅限 @ 的模型」。

无需注册 ModelJam 账号。中文和英文可以在「设置」里切换。

## 把一种好用的讨论方式保存下来

点击输入框模式选择旁的流程图标。点一个角色可以修改职责，拖动两个角色可以交换成员。同一个模型也能担任多个角色。发送前，编辑器会显示本轮可能调用模型的次数。

| 模板 | 适合的任务 | 示例文件 |
| --- | --- | --- |
| **规划与反思** | 把邮件草稿改成一封请求明确的邮件。评审通过就省去修订。 | [润色邮件](examples/email-polish.json) |
| **并行分工** | 一边排日程，一边检查时间冲突，最后合并成一周计划。 | [安排一周](examples/weekly-plan.json) |
| **分歧核查** | 比较两种方案，找出会改变决策的关键分歧再核查。 | [做个决定](examples/decision-brief.json) |
| **方案竞选** | 让两位老师各举一个例子，再选优改写成更容易理解的讲解。 | [学一个概念](examples/learn-by-example.json) |

下载示例的原始 JSON，点击「导入」，检查角色说明并分配成员，选择「使用此架构」。也可以「从头搭建」，安排 2 至 8 个角色，每个阶段最多 3 个角色并行。运行后点「查看执行图」，可以逐个查看输出、跳过的分支和失败的步骤。

## 数据、记忆与费用

- **房间和偏好**保存在本机。每个房间的未发送草稿保留到应用关闭。可以搜索对话、插入文本文件、导出 Markdown 记录，也可以单独导出带角色说明的工作流。
- **房间记忆**可以逐条共享、暂停或只在本机保存。模型提出的记忆建议需要你确认。示例记忆默认不共享。
- **模型服务**会收到你发给它的问题、附加文本和已启用的上下文。圆桌和工作流可能把上一位模型的回复传给下一位。账号模式下，服务商也可能保留会话。
- **调用会消耗额度。** 每个角色和每次接力都可能计费。停止后将取消后续安排，服务商已收到的请求仍可能执行完毕。

涉及敏感内容前，请阅读[数据处理说明](SECURITY.md)。ModelJam 是独立项目，与[各模型提供商](assets/brands/ATTRIBUTION.md)无隶属关系。

## 从源码运行

开发环境使用 Node.js 24 和 npm。下载桌面版无需安装这些工具。

```sh
git clone https://github.com/ZivvyYan/ModelJam.git
cd ModelJam
npm ci
npm start
```

`npm test` 运行离线测试。`npm run preview` 提供本地网页预览，桌面连接在预览里不可用。界面验证和 Windows 打包见[开发指南](CONTRIBUTING.md)。

[架构与研究依据](docs/architecture.md)　·　[连接排查](adapters/README.md)　·　[MIT 许可](LICENSE)

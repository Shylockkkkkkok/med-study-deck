# 医学复习卡与题库 · med-study-deck

一个通用的 Agent Skill：把医学课程的 PDF、Word 和 PowerPoint 资料整理成可在浏览器离线使用的单文件 HTML，内含分章记忆卡、自动判分的习题和答案解析。

按 [Agent Skills](https://agentskills.io) 格式编写，任何读取 `SKILL.md` 的 agent 都能安装使用：**Claude Code、Codex、Cursor、OpenCode、Gemini CLI、GitHub Copilot、Windsurf、Cline、Roo Code** 等。

## 安装

### 方式一：通用技能生态（推荐）

```bash
npx skills add Shylockkkkkkok/med-study-deck
```

首次运行会让你选择技能和目标 agent；加 `-g` 安装到所有项目可用：

```bash
npx skills add Shylockkkkkkok/med-study-deck -g
```

只想装到 Claude Code、跳过交互：

```bash
npx skills add Shylockkkkkkok/med-study-deck -g -a claude-code -y
```

### 方式二：本仓库自带的安装器

从 GitHub 直接运行，无需先发布 npm：

```bash
npx github:Shylockkkkkkok/med-study-deck
```

发布到 npm 后也可以直接用包名（`npx med-study-deck`）。安装器会自动识别本机已安装的 agent，把技能装到用户级技能目录；没有识别到时会装到通用的 `~/.agents/skills`。

| 命令 | 作用 |
| --- | --- |
| `npx github:Shylockkkkkkok/med-study-deck` | 自动识别 agent 并安装 |
| `... --list` | 查看检测到的 agent 和安装状态 |
| `... --target claude-code,codex` | 指定目标 agent；可选 `cursor`、`gemini-cli`、`opencode`、`github-copilot`、`windsurf`、`universal`、`all` |
| `... --project` | 安装到当前项目（如 `.claude/skills`）而非用户目录 |
| `... --dir ./my-skills` | 安装到任意技能目录 |
| `... --uninstall` | 卸载 |
| `... --dry-run` | 只预览，不写文件 |
| `... --force` | 覆盖已有且不属于本技能的目录 |

Windows PowerShell、macOS 和 Linux 用法相同。安装后重启 agent 即可加载。

### 方式三：手动安装

把仓库里的 `skills/med-study-deck` 整个文件夹复制到目标 agent 的技能目录：

| Agent | 用户级目录 |
| --- | --- |
| Claude Code | `~/.claude/skills/med-study-deck` |
| Codex | `~/.codex/skills/med-study-deck`（`CODEX_HOME` 下同理） |
| Cursor | `~/.cursor/skills/med-study-deck` |
| OpenCode | `~/.config/opencode/skills/med-study-deck` |
| 通用（Amp、Cline、Copilot 等） | `~/.agents/skills/med-study-deck` |

```powershell
# Windows PowerShell
git clone --depth 1 https://github.com/Shylockkkkkkok/med-study-deck.git "$env:TEMP\med-study-deck"
Copy-Item -Recurse "$env:TEMP\med-study-deck\skills\med-study-deck" "$env:USERPROFILE\.claude\skills\"
```

```bash
# macOS / Linux
git clone --depth 1 https://github.com/Shylockkkkkkok/med-study-deck.git /tmp/med-study-deck
cp -R /tmp/med-study-deck/skills/med-study-deck ~/.claude/skills/
```

更新：重新运行任一安装方式即可覆盖旧版本；用方式一安装的还可以运行 `npx skills update`。

## 使用

在 agent 中上传文件，或提供本地文件和目录路径，然后用自然语言调用：

> 把这些神经病学讲义和习题按章节做成离线 HTML。覆盖各节重点，多出有区分度的病例和鉴别题。每张卡、每道题标出来源和位置。

Codex 里也可以显式写 `$med-study-deck`。可以补充指定章节、题型比例、复习范围和希望重点练习的内容。合用讲义与题库时，技能会用讲义核对答案，用试题了解考试问法。遇到切片、脑电图或影像题，会把作答所需的图嵌在题里。

## 环境要求

技能本身只是文本，安装不需要额外依赖。生成 HTML 时需要一个脚本运行环境，二者有其一即可：

- **Node.js 18+**（`node <技能目录>/scripts/deck.mjs ...`），或
- **Python 3.9+**（`python <技能目录>/scripts/audit_deck.py ...`）

两个脚本只使用标准库，不联网。

## 打开 HTML 练习

- **记忆卡**：翻面查看答案并自评。点「记住了」后下一张卡滑入。点「再练一次」会收起当前答案。
- **习题**：单选和多选自动判分，提交后显示解析。简答题提供参考答案和评分要点，可对照自评。
- **章节和进度**：可以按章筛选。练习进度保存在当前浏览器，电脑和手机各自记录。
- **手机使用**：可以把 HTML 发到手机，用支持本地 HTML 交互的浏览器打开。若文件预览无法答题，可以在可信的同一 Wi-Fi 下通过电脑提供的局域网页面访问。
- **完全离线**：样式、脚本、题目和图片都嵌在单个 HTML 里，不请求任何外部资源。

## 内容质检

生成前逐章检查覆盖范围，优先为同一考点保留有独立学习价值的问法。脚本会检查重复或高度相似的题面、缺失的出处、无实质内容的答案或解析、选项字母冲突，以及正确选项位置过于集中等问题。医学答案和图像还需回到原资料逐项核对。无法修复的条目会从最终练习中移除。[查看质检规则](skills/med-study-deck/references/quality-review.md)

## 用已有 JSON 生成 HTML

准备好题库数据后，在仓库根目录运行（Node.js 18+）：

```bash
node skills/med-study-deck/scripts/deck.mjs audit deck.json
node skills/med-study-deck/scripts/deck.mjs build deck.json study.html
```

或者用 Python 3.9+ 运行功能相同的脚本：

```bash
python skills/med-study-deck/scripts/audit_deck.py deck.json
python skills/med-study-deck/scripts/build_deck.py deck.json study.html
```

`deck.json` 需要包含标题、至少一张记忆卡和至少一道习题，支持内嵌题图。[查看完整数据格式和 JSON 示例](skills/med-study-deck/references/deck-format.md)

## 仓库结构

| 路径 | 用途 |
| --- | --- |
| [`skills/med-study-deck/SKILL.md`](skills/med-study-deck/SKILL.md) | 技能入口，agent 按它执行工作流程 |
| [`skills/med-study-deck/agents/openai.yaml`](skills/med-study-deck/agents/openai.yaml) | Codex 显示名称和调用示例 |
| [`skills/med-study-deck/assets/deck.html`](skills/med-study-deck/assets/deck.html) | 离线练习页模板 |
| [`skills/med-study-deck/references/`](skills/med-study-deck/references/) | 数据格式和内容质检规则 |
| [`skills/med-study-deck/scripts/`](skills/med-study-deck/scripts/) | 题库校验和 HTML 生成脚本（Node.js 与 Python） |
| [`bin/install.js`](bin/install.js) | `npx` 安装器 |
| [`package.json`](package.json) | npm 包描述，声明 `med-study-deck` 命令 |

## English quick start

`med-study-deck` is an agent skill that turns medical PDFs, Word documents, and slide decks into a single offline HTML study page with flip-to-self-check flashcards, auto-graded quizzes, per-chapter progress, and embedded figures.

```bash
npx skills add Shylockkkkkkok/med-study-deck -g        # any compatible agent
npx github:Shylockkkkkkok/med-study-deck               # auto-detect local agents
```

Then ask your agent: *"Turn these pathology handouts into an offline flashcard and quiz deck, with sources on every item."* The helper scripts need Node.js 18+ or Python 3.9+, use only the standard library, and never touch the network.

## License

[MIT](LICENSE)

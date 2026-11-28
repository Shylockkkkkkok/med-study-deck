# 医学复习卡与题库

`$med-study-deck` 是一个 Codex 技能。它把医学课程的 PDF、Word 和 PowerPoint 资料整理成一个可在浏览器离线使用的 HTML 练习包，内含分章记忆卡、习题和答案解析。

## 安装

在 Windows PowerShell 中，将仓库克隆到 Codex 的用户技能目录。

```powershell
git clone https://github.com/Shylockkkkkkok/med-study-deck.git "$env:USERPROFILE\.codex\skills\med-study-deck"
```

如果你设置了自定义的 `CODEX_HOME`，请将仓库克隆到该目录下的 `skills/med-study-deck`。已通过 Git 克隆安装的用户，可以在技能目录中运行 `git pull --ff-only` 更新。

## 用医学资料生成练习

在 Codex 中上传文件，或提供本地文件和目录路径，再用下面的提示词调用技能。

> `$med-study-deck` 把这些神经病学讲义和习题按章节做成离线 HTML。覆盖各节重点，多出有区分度的病例和鉴别题。每张卡、每道题标出来源和位置。

可以补充指定章节、题型比例、复习范围和希望重点练习的内容。合用讲义与题库时，技能会用讲义核对答案，用试题了解考试问法。遇到切片、脑电图或影像题，可把作答所需的图嵌在题里。

## 打开 HTML 练习

- **记忆卡**：翻面查看答案并自评。点「记住了」后下一张卡滑入。点「再练一次」会收起当前答案。
- **习题**：单选和多选自动判分，提交后显示解析。简答题提供参考答案和评分要点，可对照自评。
- **章节和进度**：可以按章筛选。练习进度保存在当前浏览器，电脑和手机各自记录。
- **手机使用**：可以把 HTML 发到手机，用支持本地 HTML 交互的浏览器打开。若文件预览无法答题，可以在可信的同一 Wi-Fi 下通过电脑提供的局域网页面访问。

## 内容质检

生成前逐章检查覆盖范围，优先为同一考点保留有独立学习价值的问法。脚本会检查重复或高度相似的题面、缺失的出处、无实质内容的答案或解析、选项字母冲突，以及正确选项位置过于集中等问题。医学答案和图像还需回到原资料逐项核对。无法修复的条目会从最终练习中移除。[查看质检规则](references/quality-review.md)

## 用已有 JSON 生成 HTML

如果已经准备好题库数据，可以在仓库根目录用 Python 3.9 或更高版本运行以下命令。两个脚本使用 Python 标准库。

```bash
python scripts/audit_deck.py deck.json
python scripts/build_deck.py deck.json study.html
```

`deck.json` 需要包含标题、至少一张记忆卡和至少一道习题。支持内嵌题图。[查看完整数据格式和 JSON 示例](references/deck-format.md)

## 仓库文件

| 路径 | 用途 |
| --- | --- |
| [`SKILL.md`](SKILL.md) | Codex 识别技能并执行的工作流程 |
| [`agents/openai.yaml`](agents/openai.yaml) | 技能显示名称和调用示例 |
| [`assets/deck.html`](assets/deck.html) | 离线练习页模板 |
| [`references/`](references/) | 数据格式和内容质检规则 |
| [`scripts/`](scripts/) | 题库校验和 HTML 生成脚本 |

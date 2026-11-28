# HTML 练习包的数据格式

JSON 为 UTF-8。根对象需要 `title`、`cards`、`questions`。两组均至少一条。用数组顺序控制章节和条目展示顺序，同一章节的 `topic` 使用相同写法。

```json
{
  "title": "人体功能学 · 心脏泵血",
  "cards": [
    {
      "topic": "心动周期",
      "prompt": "心率为 75 次/分时，一个心动周期为 ____ 秒。",
      "answer": "0.8 秒",
      "note": "心动周期（秒）= 60 ÷ 心率（次/分）。",
      "source": "《血液循环》PDF 第 1 页"
    }
  ],
  "questions": [
    {
      "topic": "心动周期",
      "type": "single",
      "prompt": "心率为 75 次/分时，一个心动周期多长？",
      "options": [
        {"text": "0.4 秒", "correct": false, "reason": "这是讲义给出的全心舒张期时长。"},
        {"text": "0.8 秒", "correct": true, "reason": "60 ÷ 75 = 0.8。"},
        {"text": "1.25 秒", "correct": false, "reason": "75 ÷ 60 得出每秒搏动次数。"},
        {"text": "2 秒", "correct": false}
      ],
      "explanation": "先把每分钟 60 秒除以每分钟的心搏次数。",
      "source": "《血液循环》PDF 第 1 页"
    }
  ]
}
```

- 通用必填字段为 `topic`、`prompt`、`source`。卡片需要 `answer`，可用 `note` 补充。纯文本支持换行。
- 习题的 `type` 可用 `single`、`multiple`、`short`。选择题需要 2–8 个互异选项及 `explanation`。单选只有一个正确项。多选至少两个正确项。每个选项都需要布尔值 `correct`，可选 `reason`。显示字母由选项顺序产生。
- 简答用 `answer` 提供参考答案，`explanation` 提供评分点或推理根据。页面保留用户提交的答案，并提供对照自评。
- 卡片或习题可带 `image` 对象，例如 `{"file":"slide-05.png","alt":"标出待辨识区域的病理切片"}`。路径相对于 JSON 目录，支持 PNG、JPEG、WebP、GIF，并会嵌入 HTML。可用 `side: "answer"` 指定揭晓后再显示，默认在题面。替代文字与文件名避免提前给出答案。
- 生成器会拒绝字段缺失、重复题面、重复选项和正确项数量不合法等格式问题。答案与原资料是否一致需要内容审核。

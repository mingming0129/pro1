# 本仓库对照：skill ↔ 产品识别

这不是微调（fine-tune）。产品默认模型仍是 `gpt-4o-mini`（`OPENAI_EASE_MODEL` 可换）。让识别变聪明，靠提示词、分视角调用、裁切复核和评测用例，不靠在浏览器里「训练」。

## 架构

```
浏览器一次 POST /api/ease/detect
  → 服务端按面并行 OpenAI（正/反/侧各一张）
  → sanitizeMarks：错面丢掉、开襟丢套头、扣子去重、坐标夹取
  → 不补拉链假线、不换成默认领圈
  → 空标则用户自己点
```

| Skill 概念 | 本仓库位置 |
|---|---|
| 全图识别 | `src/app/api/ease/detect/route.ts` 的 `promptForView` |
| 分视角、缩小 enum | 同文件 `FEATURES_BY_VIEW` |
| 后处理不编几何 | `src/shared/blocks/ease/rules.ts` `normalizePoints` |
| 客户端压缩 | `src/shared/blocks/ease/detect-client.ts`（边 1536、JPEG 0.85） |
| 规则表难/中 | `src/shared/blocks/ease/rules.ts` `RULES` |
| 条件判断文案 | `src/config/locale/messages/{en,zh}/pages/demo.json` 与 `pages/ease.json` |
| 评测用例 | 本 skill `evaluation.md`；规则单测 `rules.verify.ts` |

## 五个产品部件

Skill 的 `parts[]` 可以更细（袖扣、半开襟、袖窿）。写入产品 `marks` 时只映射这些：

| 产品 feature | skill dimension | 允许面 | 点怎么标 |
|---|---|---|---|
| 前拉链 | fastening / opening | front | 拉链齿上窄折线，2–8 点，从上到下 |
| 后拉链 | fastening / opening | back | 同上 |
| 小扣子 | fastening | front | 每颗可见扣中心，1–12；装饰扣不要标成真扣 |
| 套头 | opening / space | front, side | 仅封闭套头；领洞小椭圆。前开襟则省略 |
| 袖口 | space | front, back, side | 袖口开口 1–2 点，不是肩 |

未见就省略。不要为填满报告而编点。

## 怎么「训练」产品 AI

按优先级，不要一上来换 YOLO 或改默认模型：

1. **改提示词**：只改 `promptForView`。把本 skill 的禁令写进去：未见不标、正面未见不能断定无背扣、开襟不标套头、袖口不是肩。
2. **加第二遍局部复核**（尚未做）：先出 marks，再按 bbox 裁切送回模型，对应 skill 第 3 步 `crops`。模糊图只要求一项补拍，不编细节。
3. **用 evaluation.md 三场景回归**：同衣不同人（事实坐标不变、建议可变）；信息缺失（不猜暗扣/后背）；版型与几何（针织不推弹性）。
4. **收标注样本**：把用户改过的 marks 存成 JSON（图 + 点），做 few-shot 或以后微调。现在 API 不存图。
5. **换模型**：设 `OPENAI_EASE_MODEL`（如 `gpt-4o`）做对照，不改代码默认值，除非用户明确要求。

## 改识别时禁止

- 不在 sanitize 里补 `y±0.08` 假拉链或 `defaultRing` 领圈。
- 不把 skill 的 `assessment.json` 直接当 `/api/ease/detect` 响应；产品响应仍是 `Mark[]`。
- 不把舒适度、弹性、勒颈写进 observations。
- 不把所有老人写成同一种身体条件；Demo 用 `profile`，`/ease` 不做人的能力问卷。

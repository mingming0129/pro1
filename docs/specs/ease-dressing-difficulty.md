# Spec: `/ease` 老年上衣穿脱诊断（比赛 Demo）

Status: REVISED DRAFT — waiting for confirmation
Supersedes: 单张照片 + 最多两句改法 的旧稿
Keeps: office-hours 的宿主约束（ShipAny 网页、不登录、图不上传服务器、AI 最后做、复用 shadcn）
Host: shipany-two（Next.js 16, next-intl `en`/`zh`）

## 这次改了什么

用户核心目标（2026-08-14 修订）：

1. 使用者是**老年人自己**（大字、少步、能自己拍）。
2. 上传 **2–5 张**衣服照片，不是一张。
3. **正面、背面强制**；**侧面可选**（0–3 张）。
4. 产出是一份**报告**：哪些部位可能不好穿脱，建议裁缝怎么改。
5. 这是比赛 demo，**第一帧必须有亮点**。

不再做：单图流程、改造建议封顶两句、示例图各只有一张。

已落地代码：`(ease)` 壳层可保留。`mergeReport` / 规则预览卡片要按本修订改成「发现列表」，确认后再改代码。

## 问题

老人手里已经有上衣。一张正面看不出后拉链，一张背面看不出前襟扣子。缺口是把衣服转一圈看清楚，再给一张能拿去改衣店的短任务单。不是商城，不是识图 App，不是裁缝 CAD。

## 比赛亮点（评委 20 秒第一帧）

**正反对照色块 + 裁缝任务单。**

评委看到的不是「这是拉链，置信度 0.92」，而是：

- 同一件衣服的**正面、背面并排**（有侧面就带上）。
- 红色/黄色色块落在**正确的那一面**上：后拉链在背面，小扣子在正面。
- 报告是可朗读的任务单：部位 · 难/中 · 在哪一面 · 为什么难穿 · 建议裁缝改什么 · 改完后怎样。

演示口播（约 15 秒）：「正面扣子红的，背面拉链也是红的。裁缝：扣子换磁吸，拉链改到前面。」

v1 仍然**不接视觉模型**。点选是输入，规则表是产品。模型以后只是替你点。假装有 AI 会在换图时穿帮；正反对照本身就是和「单张识图」的差异。

## 锁定规则

- 路由：`/{locale}/ease`。演示语言中文。
- 一页三步客户端向导：收图 → 点部位 → 报告。状态只在 React state。图片只用 `URL.createObjectURL`，**禁止** `/api/storage/upload-image`、`/api/ai/generate`、登录、积分。
- 照片槽位：
  - `front`：1 张，**必填**
  - `back`：1 张，**必填**
  - `sides`：0–3 张，可选
  - 合计 2–5 张。缺正面或背面，不能进入点部位。
- 特征仍是老年女性上衣四项：`后拉链` / `前拉链` / `小扣子` / `套头`。
- 红 = 难，黄 = 中。v1 不用绿。
- 色块只存中心 `{x,y}`（相对该张图显示框 0..1）+ 所在槽位。显示尺寸 `max(44, shortSide * 0.12)`。
- 特征必须点在允许的那一面（见下表）。点错面：不落块，toast 说明去哪张图点。
- 失败态只有：非图片、HEIC 解码失败、缺正面/背面、一张标记都没有。不检测摄像头、不测亮度。
- 不做裁缝图纸、不做人的能力问卷。

## 复用策略（不变）

不另做设计系统。`(ease)` layout 已强制浅色，并写死 token（奶油底、黑字、`--primary: #111`）。继续用 `Button` / `Card` / `Badge` / `ToggleGroup` / `Label` / `toast` / `ErrorBoundary` / `BrandLogo`。

字号：标题 28px，正文 18px，按钮 20px / 最小高度 56px，色块 ≥ 44px。ease 文件里禁止 `dark:`。

| 组件 | 决策 |
|---|---|
| `ImageUploader` | 不用、不改。它会上传存储。 |
| `(landing)` Header/Footer | 不用。 |
| `LocalImagePicker` | 新建，**每个槽位调用一次**（一次一张）。不要 `input multiple` 一把传 5 张——老人分不清哪张是正面。 |
| 示例图 | `next/image` 只用于 `public/ease/**` 静态文件。 |
| 点选叠加 | 原生 `<img>` + 绝对定位 `div`。 |

### `LocalImagePicker`

每个槽位一个。Props：

```ts
type LocalImagePickerProps = {
  capture?: 'environment';
  accept?: string; // default image/*
  label: string;
  onPicked: (objectUrl: string) => void;
};
```

- 拍照带 `capture="environment"`。桌面退化为选文件。不检测有无摄像头。
- 非图片 → 「请选一张照片」。HEIC 失败 → 「请改用相册里的 JPG」。
- 成功：`createObjectURL`，由调用方 revoke 旧 URL。

## 文件地图

```
src/app/[locale]/(ease)/layout.tsx              # 已有：forced light + BrandLogo
src/app/[locale]/(ease)/ease/page.tsx           # 挂向导
src/shared/blocks/ease/ease-shell.tsx           # 已有
src/shared/blocks/ease/ease-wizard.tsx
src/shared/blocks/ease/local-image-picker.tsx
src/shared/blocks/ease/photo-slots.tsx          # 正面/背面/侧面槽
src/shared/blocks/ease/garment-photo.tsx
src/shared/blocks/ease/ease-report.tsx          # 正反对照 + 任务单
src/shared/blocks/ease/rules.ts                 # 规则 + mergeReport → findings
src/shared/blocks/ease/types.ts
src/config/locale/messages/{zh,en}/pages/ease.json
public/ease/demo-jacket/front.jpg
public/ease/demo-jacket/back.jpg
public/ease/demo-jacket/side.jpg                # 可选，示例里带一张
public/ease/demo-jacket/session.json
```

不要放进 `(landing)`。v1 不做后台导航入口。

## 类型

```ts
export type Feature = '后拉链' | '前拉链' | '小扣子' | '套头';
export type Difficulty = '难' | '中';
export type View = 'front' | 'back' | 'side';
export type SideIndex = 0 | 1 | 2;
export type Source = 'camera' | 'album' | 'example';

export type Mark = {
  feature: Feature;
  view: View;
  sideIndex?: SideIndex; // 仅 view === 'side'
  x: number;
  y: number;
};

export type Photos = {
  front: string | null;      // object URL 或 /ease/... 静态路径
  back: string | null;
  sides: string[];           // 0..3
};

export type Session = {
  photos: Photos;
  source: Source | null;
  marks: Mark[];
};

export type Step = 1 | 2 | 3;

export type RuleRow = {
  feature: Feature;
  difficulty: Difficulty;
  color: 'red' | 'yellow';
  allowedViews: View[];
  why: string;          // 为什么难穿
  tailor: string;       // 建议裁缝怎么改
  after: string;        // 改完后怎样
};

export type Finding = {
  feature: Feature;
  difficulty: Difficulty;
  view: View;           // 色块所在面（用于对照图）
  why: string;
  tailor: string;
  after: string;
};

export type Report = {
  title: '穿脱偏难' | '穿脱一般';
  viewsUsed: View[];    // 例如 ['front','back'] 或带 side
  findings: Finding[];  // 表顺序，全部列出，不再截成两句
};
```

`x,y` 相对**那一张** `<img>` 的显示框。示例 JSON 里的 `w,h` 忽略。

## 规则表

| feature | difficulty | color | 允许点在 | 为什么难穿 | 建议裁缝 | 改完后 |
|---|---|---|---|---|---|---|
| 后拉链 | 难 | 红 | 背面 | 手要伸到背后才能拉上 | 改到前面，或加一根大拉环 | 不用把手伸到背后 |
| 前拉链 | 中 | 黄 | 正面 | 拉头小，手指不好捏 | 加大拉环 | 手指轻轻一拉就能开合 |
| 小扣子 | 难 | 红 | 正面 | 扣眼小，手指不灵活就扣不上 | 换成大扣或磁吸扣 | 对准就能合上 |
| 套头 | 中 | 黄 | 正面或侧面 | 胳膊要抬过头顶才能套进去 | 改成开襟 | 不用把头钻进领口 |

色块：红 `#c62828`，黄 `#f9a825`。标签写在色块外侧；写不下就只靠按钮/报告上的字。

点在不允许的面：忽略点击，toast 例如「后拉链请点背面这张」。

当前面只显示**允许在这一面点的特征按钮**（背面默认只出现后拉链）。减少老人选错。

### `mergeReport(marks, photos): Report | null`

- `marks.length === 0` → `null`（「看报告」不可用）。
- 忽略未知 feature、以及 `view` 不在该 feature `allowedViews` 里的 mark（防御脏 JSON）。
- 同一 feature 只保留一块（后点替换先点）。
- `title`：任一难 → `穿脱偏难`，否则 `穿脱一般`。
- `viewsUsed`：实际有照片的面，顺序 front → back → side。
- `findings`：按规则表顺序，**全部**输出（最多 4 条，不再截两句）。每条带 `view`（该 mark 所在面），供报告对照图高亮。

## 向导

单一 client 组件。状态：`{ step, session, activeView, selectedFeature }`。
`activeView` 在步骤 2/3 切换正/背/侧。`selectedFeature` 仅步骤 2。

### 步骤 1 — 收图（2–5 张）

大字提示：「正面、背面都要拍。侧面可以不拍。衣服铺平，拉链或扣子对着镜头。」

三个槽位 UI（不是三个互斥入口）：

1. **正面**（必填）— 拍照 / 相册；有图则显示预览，可重拍。
2. **背面**（必填）— 同上。
3. **侧面（可选）** — 「加一张侧面」。最多 3 张，每张可删。未加时不挡「下一步」。

拍照、相册都走 `LocalImagePicker`，写入对应槽，**清空该槽上的 marks**（换图即作废旧点）。其它槽的图和点保留。

换示例：**「用示例衣服」** 一个入口，载入 `demo-jacket` 的正 + 背 + 侧 和预填 marks，**直接进报告**（跳过点选）。评委 20 秒路径。自己拍的必须走点选。

「下一步」仅当 `front` 与 `back` 都有值。否则按钮下 18px：「还要拍正面」和/或「还要拍背面」。

从步骤 2 返回：槽位里的图还在，有「下一步」回到步骤 2（保留全部 marks）。

### 步骤 2 — 按面点部位

- 顶上一排面切换（`ToggleGroup`）：正面 / 背面 / 有侧面则 侧面1…。只列出已有照片的面。
- 当前面显示 `GarmentPhoto`（可点）。
- 其下特征按钮：只列出 `allowedViews` 包含当前面的项。
- 命中：
  - 点到已有色块 → 只删除。
  - 点空白且已选特征 → 该 feature 全局只一块（若曾点在另一面，删旧的，落在当前面）。
  - 点空白且未选特征 → toast「先点下面的按钮」。
- 不拖拽。
- 「看报告」在 `marks.length === 0` 时禁用，文案「先点出拉链或扣子」。
- 「上一步」回步骤 1。

### 步骤 3 — 报告（亮点页）

上半：**正反对照**。正面、背面并排（窄屏上下叠）。有侧面则下面一排小图。每张只画落在该面上的色块，只读。这是评委第一帧。

下半：**裁缝任务单**（`Card`）：

- 标题 28px：`穿脱偏难` 或 `穿脱一般`
- 一行：已看正面、背面（有侧则加侧面）
- 每条 finding 一块，18px：
  - `{feature} · {难|中}`（红/黄 Badge）
  - 在{正面/背面/侧面}
  - 为什么：…
  - 建议裁缝：…
  - 改完后：…

「上一步」回步骤 2，marks 保留。「再看一件」revoke 所有 blob，重置 Session，回步骤 1。

## `GarmentPhoto`

```ts
type GarmentPhotoProps = {
  src: string;
  marks: Mark[]; // 调用方已滤成当前面
  interactive: boolean;
  onBlankTap?: (x: number, y: number) => void;
  onBlobTap?: (feature: Feature) => void;
};
```

点击坐标相对该 `<img>`。色块命中：到中心距离 `< sizePx/2`，重叠取最近。无 canvas、无热力渐变。

## 文案（中文为准）

`pages/ease.json` 承载界面句；规则表的 why/tailor/after 也放进 messages，`rules.ts` 只留 id、难度、颜色、allowedViews。

关键句：

- 标题：这件衣服好不好穿？
- 收图提示：正面、背面都要拍。侧面可以不拍。衣服铺平，拉链或扣子对着镜头。
- 槽名：正面、背面、侧面、加一张侧面
- 缺槽：还要拍正面 / 还要拍背面
- 面切：正面 / 背面 / 侧面
- 看报告 / 先点出拉链或扣子 / 先点下面的按钮
- 点错面：后拉链请点背面这张（按 feature 各写一句）
- 报告小标题：建议裁缝怎么改
- 再看一件 / 用示例衣服
- 错误：请选一张照片 / 请改用相册里的 JPG

## 示例资产

`public/ease/demo-jacket/session.json`：

```json
{
  "photos": {
    "front": "/ease/demo-jacket/front.jpg",
    "back": "/ease/demo-jacket/back.jpg",
    "sides": ["/ease/demo-jacket/side.jpg"]
  },
  "marks": [
    { "feature": "小扣子", "view": "front", "x": 0.50, "y": 0.52 },
    { "feature": "后拉链", "view": "back", "x": 0.50, "y": 0.40 }
  ]
}
```

照片：同一件老年女性上衣的真实正/背（侧可选）。JSON 坐标必须对得上。占位 JPG 可以先用，上场前换成真衣。

## 验收

- [ ] `/zh/ease` 无落地页头尾、无登录。
- [ ] Network：向导过程无 storage 上传、无 AI generate、无积分接口。
- [ ] 只有正面：不能进步骤 2，提示还要拍背面。正+背：可以进。正+背+最多 3 侧：可以进。试图加第 4 张侧面：按钮消失或不可用。
- [ ] 自拍路径：正+背 → 在背面点后拉链、正面点小扣子 → 报告上两张图各有对应色块，任务单两条（难/中、为什么、裁缝、改完后）。
- [ ] 示例衣服：一键进报告，正反对照 + 预填色块，同一套 `EaseReport`。
- [ ] 后拉链按钮在正面切换下不出现；若脏数据点在正面，merge 忽略。
- [ ] 三条以上发现全部列出，不再截成两句。
- [ ] 换正面照片：只清正面上的 marks，背面点保留。
- [ ] 再看一件：全部清空。
- [ ] 非图片 toast，停在步骤 1。
- [ ] 字号/对比度仍是 28/18/56、黑字奶油底。
- [ ] 评委口播能对着报告页 20 秒讲完：「正面扣子红的，背面拉链红的，改磁吸、改到前面。」

## 明确不做

登录、积分、微信小程序、视觉模型、Fashionpedia、canvas 热力图、裁缝图纸、身体能力问卷、亮度/摄像头检测、拖拽色块、绿色「容易」、`ImageUploader`、把多张图一次 `multiple` 丢进去让老人自己分类。

## 实现顺序（修订）

1. ~~壳层~~ 已完成。
2. **改** `types` / `rules` / `mergeReport`：`Mark.view`、findings 全量、allowedViews。页面预览改成 2–3 条任务单样例（含「在背面」）。
3. 步骤 1 槽位：正面/背面必填，侧面 0–3，`LocalImagePicker` 每槽一次。
4. 步骤 2：按面切换 + 过滤特征按钮 + 点选。
5. 步骤 3：正反对照图 + 任务单；示例 `demo-jacket`。
6. i18n 与错误 toast。
7. 真衣走一遍（含翻面拍照），超时或看不清先改文案。

## 测试

无测试框架则保留 `rules.verify.ts`：空 marks、单后拉链、正扣+背链、非法面的 mark 被忽略、findings 不被截成 2 条。

## 确认前不写下一刀代码

本修订确认后，先改第 2 项（`mergeReport` → findings），再继续槽位收图。

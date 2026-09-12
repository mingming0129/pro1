---
name: assess-top-dressing
description: >-
  Assess upper-body garment dressing accessibility from photos: openings,
  fasteners, neck, cuffs, and mobility-conditioned judgments. Use when the user
  provides a top photo, shopping screenshot, or asks about 上衣穿脱、适老服装、领口、纽扣、袖口,
  detect accuracy, OpenAI vision prompts, or “the AI is dumb / how do I train it”.
  Also use when editing /api/ease/detect, detect-client, or ease/demo reports.
  Excludes diagnosis, exact sizing from photos, outfit styling, and lower-body garments.
---

# 上衣穿脱评估

把上衣照片转成可追溯的部件记录与中文判断。核心是：**看到什么 → 可能是什么结构 → 需要什么动作 → 对这个使用者意味着什么。** 不把漂亮标注当成识别准确率，不把老年人当成同一种身体条件。

本仓库产品路径（`/` Demo、`/ease`）只认五个部件：`后拉链` / `前拉链` / `小扣子` / `套头` / `袖口`。改识别提示词、规则或评测时先读 [product-mapping.md](references/product-mapping.md)。在对话里直接评一张图时，走下面完整流程并写 `assessment.json`。

## 输入与输出

- 输入：同一件上衣的照片／商品截图；可附身体能力、独立或协助穿脱、尺码、商品说明与面料标签。
- 默认中文；保留用户的语言选择。仅评估上衣穿脱；舒适度单列。
- 标准输出：`assessment.json`，每个视角的标注 PNG，简短结论与最有价值的补充信息。只要分析不要图片时，尊重用户请求。
- 真实照片模式：直接观察用户图片。演示模式仅在用户要模拟样本时生成未标注衣服原图，再走同一流程。显式标记生成样本；禁止沿用生成提示词作为识别证据。

## 执行流程

### 1. 接收与检查

先查看图片。确认目标衣服、正背侧视角、遮挡、画面是否完整与扣件细节清晰度。多件衣服分别建报告；只分析用户指定的对象。

有本地文件时，用下列命令生成方向规范的工作副本；所有坐标基于该副本：

```bash
python3 "$skill_dir/scripts/annotate.py" prepare --image "$input_image" --output "$work_dir/source.png"
```

先设置 `skill_dir` 为本 SKILL.md 所在目录、`work_dir` 为独立任务目录、`input_image` 为输入文件绝对路径。所有用户图像、JSON 和输出写在任务目录；不要写入已安装 skill 目录。使用脚本绝对路径；原图不覆盖，记录工作副本尺寸、方向、来源。附件没有可访问本地文件时，先完成视觉初查；要做精确原图标注必须获取图片文件，不能偷换为重新生成的衣服。

复用本轮或明确延续场景中的个人条件。缺少条件时用 `profile.origin=unspecified`，给“若抬肩困难／若手指不灵活”的分析，不阻塞基本识别。只有缺失信息会改变下一步且无法继续时才追问。演示条件写 `origin=demo` 并在图中明确显示。

### 2. 全图识别

先认大致类别和开口，再逐项扫描：领口、前／背开口与门襟、扣件、画面左右袖窿、左右袖口、肩胸及下摆轮廓。类别只是线索，不替代观察。

用 [output-schema.md](references/output-schema.md) 记录 JSON。每个部件同时记录可见性、图像来源、归一化位置、观察、推测、动作要求与未知项。

- 可见扣件分别定位；过多时按区域分组并注明“可见数量”，不要漏掉袖扣。
- “未见扣件”不能用一块没有扣子的局部证明整件无扣；覆盖检查范围或记录未展示区域。
- 袖窿指袖子与衣身连接处；不要把肩部外轮廓当成接缝。落肩只能提示结构位置，不能证明肩臂余量。
- 不可见部件保留未知、bbox=null；不要为填满图而推测位置。定位不确定时明确 approximate。

### 3. 局部复核

生成并查看候选部位裁切图：

```bash
python3 "$skill_dir/scripts/annotate.py" crops --report "$work_dir/assessment.json" --output-dir "$work_dir/inspection"
```

先写初查 JSON，判断字段可暂填 unknown；复核后再更新结论。检查纽扣／装饰、拉链头、袖扣、半开／全开襟、遮挡和接缝。裁切放大不会增加真实细节。图片模糊时，提出一项具体补拍要求。

局部识别坐标映射回工作原图；不得使用裁切图坐标直接标原图。每条证据指向真实来源；商品文字记录在 `supplemental_evidence`，不伪装成视觉观察。

### 4. 形成条件判断

阅读 [assessment-rules.md](references/assessment-rules.md)，覆盖三个维度：

| 维度 | 核心问题 |
|---|---|
| 开口与动作 | 是否套头、抬臂、伸手到背后；开口能否完全展开？ |
| 扣合操作 | 是否需要精细捏握、对齐、双手配合或反复操作？ |
| 关键活动空间 | 领口、袖窿、袖口、肩胸轮廓可能在哪里卡住？ |

输出“较友好／需留意／条件判断／待确认”及理由，说明影响的是哪类使用者。整体建议先看关键动作障碍，不做主观百分制或平均得分。

舒适度单列：照片可描述轮廓、接缝和纹理；实际领围、弹性、重量、摩擦、柔软、透气、扣合力、勒颈／卡肩均需要额外证据。即使有成分标签，也不直接宣称舒服。

### 5. 绘制与核对

默认使用确定性绘图脚本实现本流程；用户已经选择代码标注时遵循该方式。若宿主对图片编辑有更高优先级的工具要求，遵循宿主要求并说明原图保真限制，不能宣称完成了代码标注。

```bash
python3 "$skill_dir/scripts/annotate.py" validate --report "$work_dir/assessment.json"
python3 "$skill_dir/scripts/annotate.py" render --report "$work_dir/assessment.json" --output-dir "$work_dir/results"
```

脚本需要 Pillow；中文字体优先自动发现，可用 `--font`、`--bold-font` 指定。不自带识别模型，不调用外部 API，不需要 API key。视觉模型负责识别与填 JSON；脚本负责坐标、裁切、排版。没有可用字体时提供现有可读结果并说明渲染缺项，不声称图片完成。

先为各部件填写 `display` 的三条短文案（可见、判断、待确认），完整推理留在 JSON；整体依据以一两句表达。实际查看每张最终 PNG：核对编号、框的位置、文字是否溢出、局部图是否对应、左右是否正确、未知项是否显示、整体结论是否保持条件性。修正错位后重绘，通常最多两轮；仍不清楚的部位保留待确认。脚本拒绝覆盖既有输出；每轮使用新的结果目录，保留原图与旧报告。

### 6. 交付与更新

按宿主要求持久保存用户输出。安装 skill 本身遵循项目技能目录，不混为分析结果文件。展示标注图及简短判断，提供文件链接；不声称已经试穿或测量。

若用户补图／补个人条件，用 `related_part_ids` 关联不同视角的同一部位；保留来源，更新受新证据影响的部件与结论。补图推翻旧识别时，允许纠错并用 `revision_note` 说明原因。仅更换个人条件时，不改变对同一图片的观察。

## 常见错误

- 把生成模型按提示画出的标签说成检测结果 → 演示先生成原图，独立查看与复核，再标注。
- 用“像针织／高领／宽版”推断弹性、勒颈或合身 → 写出可见线索，把体验留待确认。
- 从正面未见开口断定无背扣 → 记录正面所见，保留背部未知。
- 图上结论强于 JSON／正文 → 图、记录、总结使用相同条件和状态。
- 对所有老人用同一套推荐 → 依据明确功能条件；缺少个人资料时不给无条件推荐。
- 后处理补假拉链线或默认领圈 → 本产品 sanitize 只丢不编；提示词也禁止编造未见部件。

在修改本 skill 或本仓库识别提示词后，用 [evaluation.md](references/evaluation.md) 的场景验证行为；只宣称实际执行过的检查。

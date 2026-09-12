# 输出数据与绘图约定

用 UTF-8 JSON。示例为字段格式，坐标不是任何真实衣服的答案。脚本只处理坐标、裁切和排版；结构识别与判断由视觉模型完成。

```json
{
  "schema_version": "1.0",
  "title": "上衣穿脱分析",
  "profile": {
    "origin": "user",
    "summary": "手指不灵活，抬手正常，自行穿脱"
  },
  "sources": [
    {"id": "front", "path": "/absolute/path/front.png", "view": "正面", "synthetic": false}
  ],
  "overall": {
    "status": "caution",
    "verdict": "需留意扣合操作",
    "reason": "前襟扣件可能需要反复捏握与对齐。"
  },
  "parts": [
    {
      "id": "P1",
      "name": "画面右侧袖口",
      "dimension": "space",
      "source_id": "front",
      "visibility": "clear",
      "localization": "observed",
      "bbox": [0.76, 0.72, 0.9, 0.89],
      "crop_bbox": [0.72, 0.68, 0.94, 0.93],
      "observations": ["可见袖口带与一颗圆形扣件"],
      "inferences": ["可能为可解开的袖扣"],
      "required_actions": ["若需解扣才能通过，需要捏握与对齐"],
      "assessment": {
        "status": "conditional",
        "conclusion": "对手指不灵活者可能较难",
        "reason": "仅在穿脱需要解开袖扣时成立。"
      },
      "unknowns": ["扣件是否可解开", "袖口围度与操作力"],
      "follow_up": "补拍解开袖口的照片，或试穿确认是否需要解扣。"
    }
  ],
  "unresolved": ["背面未提供，不能排除背部开口"],
  "comfort": {
    "conclusion": "仅凭照片暂不能确认舒适度",
    "known": [],
    "unknowns": ["弹性", "重量", "皮肤触感", "实际活动余量"]
  }
}
```

## 字段规则

- `profile.origin`：`user` 用户明确提供；`demo` 明确声明的演示假设；`unspecified` 未提供。未提供时 summary 写“未提供身体能力；以下为条件分析”，不能默认老人行动不便。
- `sources`：1 个或多个同一件衣服的视角；每个 source ID 唯一；多个不同衣服分别建报告。path 指向已应用 EXIF 方向的工作副本。生成样本必须 synthetic=true。可附 `width`、`height`、`sha256`（prepare 返回）；填写时必须与该工作副本一致，便于追溯坐标。
- `overall.status` 与 `assessment.status`：`favorable` 较友好、`caution` 需留意、`conditional` 条件判断、`unknown` 待确认。状态是文字提示颜色，不是分数或医学安全等级。结论由证据与个人条件决定，不取平均值。
- `dimension`：`opening` 开口与动作、`fastening` 扣合、`space` 关键活动空间、`comfort` 舒适度补充。每次覆盖前三项；舒适度始终单独记录。
- `visibility`：`clear`、`partial`、`unclear`、`not_visible`。`localization`：`observed`、`approximate`、`unavailable`。
- bbox 是当前 source 图像中的归一化 `[x0,y0,x1,y1]`，原点为左上角，x 沿宽度，y 沿高度，满足 `0<=x0<x1<=1` 与 `0<=y0<y1<=1`；不接受像素坐标。`bbox=null` 表示不定位。
- `crop_bbox` 可选，默认使用 bbox 并加少量边距。不可见部位应 bbox=null、crop_bbox=null；不画假框。完整门襟的观察应包含整个门襟，不能用一个胸前小框证明整件无扣。
- 左右用画面左右；局部裁切识别结果必须映射回工作原图。若实际裁切范围为 `(a,b,c,d)`，局部点 `(u,v)` 映射为 `(a+u(c-a), b+v(d-b))`。这里使用 crops 返回的实际裁切范围，包括自动扩边、图像边界截断及像素取整；不得拿原部件 bbox 代替实际裁切框。拼图内的空白与标题不属于裁切图，需先去除这些偏移再做局部映射。
- 精确接缝曲线如另行绘制，仍需保留对应部件 bbox 便于裁切；没有足够视觉证据时使用粗略区域并明确标注“约略定位”。
- `observations` 只写可见证据；`inferences` 写结构推测；`required_actions` 写动作需求；`assessment` 结合已知个人条件。不要在观察中写“舒服、透气、很有弹性、适合老人”。
- `unknowns` 每项尽量对应一个最小 follow_up。尺寸标签/商家说明是文本证据，不是从图片测得的结果。不要把该类文本伪装为 observations。
- 零部件也可输出：在 unresolved 说明照片不可用。优先补充一张关键图；信息不足时不生成肯定推荐。
- 每个视角的图显示该视角部件；不可定位部件放待确认栏。所有部件始终保留在 JSON 中。

## 可选补充证据与更新

- 顶层 `supplemental_evidence` 为数组；每项格式：`{"id":"E1","source":"用户提供的商品尺码表","fact":"L 码标注胸围 108 cm","related_part_ids":["P3"]}`。记录商家声称或用户测量的原始事实与来源，不视为已验证性能。
- part 可用 `evidence_ids:["E1"]` 引用补充证据；正文理由指明“据尺码表／据用户测量”。图内重要限制仍须写入 assessment.reason 或 unknowns，不能只放隐藏字段。
- part 可用 `related_part_ids:["P2"]` 关联同一部位的不同视角。新图揭示装饰扣、隐藏开口等时，可修正旧推断，写 `revision_note` 解释何种新证据导致改变；保留原图与来源，不把新证据倒写成旧照片中可见。

## 图上短文案

为每个 part 增加可选 `display`：`{"observation":"一条可见事实","judgment":"一个保留个人条件的明确判断","unknown":"关键待确认项或下一步"}`。标准交付应提供这三条短文案，脚本优先渲染它们；完整推理仍保留在其余字段中。不提供时脚本展示完整记录，用于审计。

每条通常一两行，保留“若／可能／未见”等重要限定；不得为了短而把条件结论变成肯定结论。整体 reason 同样以一两句表达关键依据，细节进入部件记录。正常图片优先标重点，避免重复框覆盖整件衣服；详细部件可分页。

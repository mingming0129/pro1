# Spec: `/ease` 老年女性上衣穿脱难度检测（v1）

Status: DRAFT — waiting for confirmation before implementation
Source: APPROVED office-hours design `huawei-dev-design-20260814-115200.md`
Host: shipany-two (Next.js 16, next-intl `en`/`zh`, shadcn/ui)
Goal: one public page a judge can demo in 20s, and an older adult can finish in ≤40s, **reusing ShipAny primitives** instead of a parallel UI kit.

## Problem

An older woman already has a top. She cannot tell *why* it is hard to put on (back zipper, tiny buttons, pullover). v1 diagnoses **the garment only**: tap features on a photo → colored blobs + a short report (who it fits, up to two alteration sentences). No login, no AI, no upload.

## Locked product rules (from office-hours)

- Route: `/{locale}/ease`. Chinese is the demo language.
- Three steps on **one client page**: 选衣 → 点部位 → 报告. React state only. No URL step, no server File transfer.
- Features (and button labels): `后拉链` / `前拉链` / `小扣子` / `套头`.
- Red = 难, yellow = 中. No green in v1.
- Blobs: store center `{x,y}` in 0..1 of the displayed `<img>` box. Display size `max(44, shortSide * 0.12)`.
- Examples skip mark step; camera/album always go through mark step.
- Failures only: non-image, HEIC decode fail, empty marks. Do **not** detect camera presence or photo brightness.

## Reuse strategy

**Do not fork a new design system.** Scope elderly-safe tokens on the `(ease)` layout wrapper so existing shadcn components pick them up.

On the layout root `div`:

1. Nested `next-themes` `ThemeProvider` with `forcedTheme="light"` (root provider in `src/app/[locale]/layout.tsx` is system/dark-capable; `color-scheme: light` alone is not enough).
2. Hardcoded CSS variables so `Button` / `Card` / `Badge` stop using purple `--primary` and gray `--muted-foreground`:

```css
--background: #f7f4ef;
--foreground: #111111;
--card: #ffffff;
--card-foreground: #111111;
--primary: #111111;
--primary-foreground: #ffffff;
--secondary: #ece8e1;
--secondary-foreground: #111111;
--muted: #ece8e1;
--muted-foreground: #111111;
--destructive: #c62828;
--border: #111111;
--ring: #111111;
--radius: 0.75rem;
```

3. Font override (root `--font-sans` is Noto Sans Mono, poor for elderly body copy):

```css
font-family: system-ui, "PingFang SC", "Microsoft YaHei", sans-serif;
```

4. Never use `dark:` classes inside ease files. Token classes (`bg-background`, `text-foreground`, `bg-primary`) **are allowed** because they resolve to the scoped values above.

Elderly type (override `text-sm` defaults with `className`):

| Role | Size |
| title | 28px / `text-[28px] leading-tight` |
| body | 18px / `text-[18px] leading-relaxed` |
| button | 20px, min-height 56px (`h-14 min-h-14 text-[20px]`) |
| blob hit | ≥ 44px |

## Component reuse table

| Piece | ShipAny source | Decision | How |
|---|---|---|---|
| Page chrome | `(auth)/layout.tsx` | **Copy pattern** | Logo top-left, children. **Omit** `ThemeToggler`. Optional `LocaleSelector` top-right (small, not a wizard step). |
| Logo | `BrandLogo` | **Reuse** | Same `envConfigs.app_name` / `app_logo` as auth. `url: '/'`. |
| Primary / secondary / outline actions | `Button` | **Reuse + className** | `size` is ignored for height; always pass `h-14 min-h-14 text-[20px]`. Default variant becomes black via scoped `--primary`. |
| Feature picker | `ToggleGroup` + `ToggleGroupItem` `type="single"` | **Reuse + className** | Four items, wrap (`flex-wrap w-full`), each `min-h-14 text-[20px]`. Selected = `bg-primary text-primary-foreground`. |
| Report shell | `Card`, `CardHeader`, `CardTitle`, `CardContent` | **Reuse + className** | Title `text-[28px]`. Do **not** use `CardDescription` (it is `text-muted-foreground text-sm` even after token override the `text-sm` stays too small). |
| Feature tags on report | `Badge` | **Reuse + className** | `text-[18px] px-3 py-1`. Hard blob: `bg-[#c62828] text-white border-transparent`. Mid blob: `bg-[#f9a825] text-[#111] border-transparent`. Do not use default purple `Badge`. |
| Labels | `Label` | **Reuse + className** | Force `text-[18px]`. |
| Local pick errors | `toast` from `sonner` | **Reuse** | Root `Toaster` already in `[locale]/layout.tsx`. Copy from next-intl, not English ImageUploader strings. |
| Crash | `ErrorBoundary` | **Reuse** | Wrap wizard. Pass **custom** `fallback` with 28/18 type and a `Button` “重新开始”. Do not ship the default English “Something went wrong”. |
| i18n | `next-intl` + `localeMessagesPaths` | **Reuse** | Add `'pages/ease'`. Files `src/config/locale/messages/{zh,en}/pages/ease.json`. Wizard uses `useTranslations('pages.ease')`. |
| Example thumbs | `next/image` | **Reuse** | Only for `/ease/*.jpg` static files. |
| Photo + blobs | native `<img>` + absolutely positioned `div`s | **New** | Blob URLs and click coordinates. Do not use `next/image` or `LazyImage` for object URLs. |
| Local file pick | — | **New thin wrapper** | See below. |
| `ImageUploader` | `src/shared/blocks/common/image-uploader.tsx` | **Do not use, do not patch** | Always `POST /api/storage/upload-image`. Design forbids that. Do not add `localOnly` in v1 (500-line upload state machine). |
| `(landing)` Header/Footer/TopBanner | `(landing)/layout.tsx` | **Do not use** | New route group `(ease)`. |
| `DashboardLayout`, `PageHeader` | settings / marketing | **Do not use** | PageHeader padding `py-16` is marketing, not elderly. |
| Credits, payments, `/api/ai/generate`, chat | — | **Do not use** | Out of scope. |
| `Empty` | `empty.tsx` | **Do not use** | Fixed `h-[50vh]`, no className, body size uncontrolled. Inline a 18px hint instead. |
| `proxy.ts` auth gate | `/admin` `/settings` `/activity` only | **No change** | `/ease` is already public. Do not add it to the session check. |

### New: `LocalImagePicker` (~80 lines)

Path: `src/shared/blocks/ease/local-image-picker.tsx`

Reuse: `Button`, hidden `<input type="file">`, `toast`.

Props:

```ts
type LocalImagePickerProps = {
  capture?: 'environment'; // 拍照
  accept?: string;         // default image/*
  label: string;
  onPicked: (objectUrl: string) => void;
};
```

Behavior:

- `capture="environment"` on the 拍照 input. Desktop falls back to file picker. **Never** feature-detect camera, **never** toast “no camera”.
- If `!file.type.startsWith('image/')` → `toast.error(t('errors.notImage'))` 「请选一张照片」.
- If the object URL cannot decode (`img.onerror`, typical HEIC) → revoke URL, `toast.error(t('errors.heic'))` 「请改用相册里的 JPG」.
- Success: `URL.createObjectURL(file)`, call `onPicked`. Caller revokes previous URL.
- One file. No drag-and-drop required in v1 (keeps the control three big buttons, not a dropzone).

## File map

```
src/app/[locale]/(ease)/layout.tsx          # forced light + token scope + BrandLogo
src/app/[locale]/(ease)/ease/page.tsx       # server page, metadata, renders wizard
src/shared/blocks/ease/ease-wizard.tsx      # client, step state
src/shared/blocks/ease/local-image-picker.tsx
src/shared/blocks/ease/garment-photo.tsx    # <img> + blob overlay + click math
src/shared/blocks/ease/ease-report.tsx      # Card + Badge + merge result
src/shared/blocks/ease/rules.ts             # FEATURES + mergeReport()
src/shared/blocks/ease/types.ts
src/config/locale/index.ts                  # add 'pages/ease'
src/config/locale/messages/zh/pages/ease.json
src/config/locale/messages/en/pages/ease.json
public/ease/back-zip.jpg
public/ease/back-zip.json
public/ease/small-buttons.jpg
public/ease/small-buttons.json
public/ease/pullover.jpg
public/ease/pullover.json
```

Do **not** put this under `(landing)`. Do **not** add a dashboard sidebar item in v1 (demo URL is enough). Optional later: one landing-header link; not this spec.

## Types

```ts
export type Feature = '后拉链' | '前拉链' | '小扣子' | '套头';
export type Difficulty = '难' | '中';
export type Mark = { feature: Feature; x: number; y: number }; // center, 0..1 of img box
export type Source = 'camera' | 'album' | 'example';
export type Session = {
  imageObjectUrl: string | null;
  source: Source | null;
  marks: Mark[];
};
export type Step = 1 | 2 | 3;

export type RuleRow = {
  feature: Feature;
  difficulty: Difficulty;
  color: 'red' | 'yellow';
  who: string;       // 适合谁
  alteration: string; // 改造
};

export type Report = {
  title: '穿脱偏难' | '穿脱一般';
  tags: Array<{ feature: Feature; difficulty: Difficulty }>;
  who: string;
  alterations: string[]; // 1 or 2 sentences, table order
};
```

`x,y` are relative to the **displayed image content box** (the `<img>` element), not the viewport and not naturalWidth. Ignore `w,h` if present in example JSON.

## Rules table (product, not UI)

Keep as a typed const in `rules.ts` (JSON is fine if imported). One row per feature. No “easy”.

| feature | difficulty | color | who | alteration |
|---|---|---|---|---|
| 后拉链 | 难 | red | 手能伸到背后的人 | 改到前面，或加一根大拉环 |
| 前拉链 | 中 | yellow | 手指还能捏住拉头的人 | 加大拉环 |
| 小扣子 | 难 | red | 手指灵活的人 | 换成大扣或磁吸扣 |
| 套头 | 中 | yellow | 胳膊还能抬过头顶的人 | 改成开襟 |

Blob paint: `red → #c62828`, `yellow → #f9a825`. Label text **outside** the blob; if it does not fit, omit the in-blob label (the feature `ToggleGroup` already names it).

### `mergeReport(marks): Report`

- Ignore unknown features.
- `title`: if any selected row is 难 → `穿脱偏难`, else `穿脱一般`.
- `tags`: one per mark, copy `{feature} · {难|中}`.
- `who`: sentence from the **highest** difficulty row. Tie → first in table order (后拉链 → 前拉链 → 小扣子 → 套头).
- `alterations`: table-order unique alteration sentences from selected rows, **max 2**. Drop the rest.

Empty `marks` is not a report; the CTA stays disabled.

## Wizard behavior

Single client component. State: `{ step, session, selectedFeature }`.

### Step 1 — 选衣

Always show three `Button`s:

1. 拍照 — `LocalImagePicker` `capture="environment"` → set `source: 'camera'`, clear `marks`, `step = 2`.
2. 相册 — `LocalImagePicker` without capture → `source: 'album'`, clear `marks`, `step = 2`.
3. 用示例图 — expands three thumbs (not a fourth route). Default highlight `back-zip`.

Hint (18px): 「把衣服铺平，拍能看见拉链或扣子的那一面。后拉链拍背面。」

Example thumb click:

- Set `imageObjectUrl` to `/ease/{id}.jpg` (static, not blob).
- `source: 'example'`.
- Fetch `/ease/{id}.json` → `{ marks: Mark[] }`.
- `step = 3` (skip mark). Same `EaseReport` as the camera path.

If `session.imageObjectUrl` is already set (user hit 上一步 from step 2): show the current photo and a **下一步** `Button` that returns to step 2 **keeping marks**. New 拍照/相册 replaces the photo and **clears marks**. New example jumps to report with that JSON.

### Step 2 — 点部位

- Photo via `GarmentPhoto` (clickable).
- `ToggleGroup` of four features under the photo. Must select a feature **before** a blank tap counts.
- Hit testing (image-local coordinates):
  - Tap existing blob → **delete only** (no new blob).
  - Tap blank + feature selected → upsert that feature’s blob at click center (one blob per feature).
  - Tap blank + no feature selected → ignore, `toast` 「先点下面的按钮」.
- No drag.
- Blob color from the rules row, immediately.
- 「看难度」 `Button` disabled when `marks.length === 0`. Helper text under it: 「先点出拉链或扣子」.
- 「上一步」 → step 1, keep photo + marks.

### Step 3 — 报告

- Same `GarmentPhoto` **read-only** (clicks do nothing). Render only marked features.
- `Card`: `mergeReport` title (28px), `Badge` tags, 适合谁, 改造 (each sentence its own 18px paragraph).
- 「上一步」 → step 2, keep marks.
- 「再看一件」 → revoke blob if any, reset `Session`, `step = 1`.

## `GarmentPhoto`

```ts
type GarmentPhotoProps = {
  src: string;
  marks: Mark[];
  interactive: boolean;
  onBlankTap?: (x: number, y: number) => void;
  onBlobTap?: (feature: Feature) => void;
};
```

- `<img src={src} alt="" className="w-full h-auto" />` inside `relative`.
- Map click: `(clientX - rect.left) / rect.width`, same for y. Clamp 0..1.
- Blob `div`: `position:absolute; left: x*100%; top: y*100%; width/height: sizePx; transform: translate(-50%,-50%); border-radius: 9999px;`.
- `sizePx = Math.max(44, Math.min(imgWidth, imgHeight) * 0.12)` from the **rendered** img box (ResizeObserver or click-time rect).
- Blob tap vs blank tap: if distance from click to a blob center `< sizePx/2`, it is a blob tap. Prefer the nearest blob if overlap.

No canvas. No heatmap gradient.

## Copy (zh source of truth)

`pages/ease.json` keys (en is a literal translation for ShipAny completeness; demo is zh):

```json
{
  "title": "这件衣服好不好穿？",
  "hint": "把衣服铺平，拍能看见拉链或扣子的那一面。后拉链拍背面。",
  "camera": "拍照",
  "album": "相册",
  "examples": "用示例图",
  "next": "下一步",
  "back": "上一步",
  "seeDifficulty": "看难度",
  "needMark": "先点出拉链或扣子",
  "needFeature": "先点下面的按钮",
  "again": "再看一件",
  "who": "适合谁",
  "alter": "可以怎么改",
  "features": {
    "后拉链": "后拉链",
    "前拉链": "前拉链",
    "小扣子": "小扣子",
    "套头": "套头"
  },
  "errors": {
    "notImage": "请选一张照片",
    "heic": "请改用相册里的 JPG"
  }
}
```

Rule sentences stay in `rules.ts` (product table), not duplicated in JSON, unless en needs a parallel table. v1: zh strings in `rules.ts`; en page still works, report may stay zh for the hackathon. If both locales must be complete, put `who` / `alteration` under `pages.ease.rules` instead — **prefer messages JSON for all user-visible strings** so next-intl stays the single copy source:

`pages.ease.rules.后拉链.who` etc. `rules.ts` then only has `feature`, `difficulty`, `color`, and message keys.

**Preferred:** `rules.ts` holds ids + difficulty/color; copy lives in `pages/ease.json`.

## Example assets

`public/ease/{id}.json`:

```json
{ "marks": [{ "feature": "后拉链", "x": 0.50, "y": 0.42 }] }
```

| id | intended marks |
|---|---|
| `back-zip` | 后拉链 (default highlight) |
| `small-buttons` | 小扣子 |
| `pullover` | 套头 |

Photos: real elderly-women’s tops, flattened, zipper/buttons visible. Placeholder JPGs are OK until real shots exist; JSON coordinates must match the actual image.

## Layout sketch

```tsx
// (ease)/layout.tsx — client wrapper for forcedTheme is required
// page.tsx can stay a server component that mounts <EaseWizard />
```

Auth-layout analog: full viewport, `bg-background text-foreground`, max width ~640px centered, padding 16px. Not `h-screen items-center` (wizard is taller than a sign-in card). Sticky footer for 上一步 / 看难度 so thumbs can reach CTAs.

## Acceptance

- [ ] `/zh/ease` (and `/ease` if default locale is zh) renders with **no** landing header/footer, **no** sign-in wall.
- [ ] DevTools Network: no `/api/storage/upload-image`, no `/api/ai/generate`, no credits/payment routes while using the wizard.
- [ ] Camera or album photo → step 2 → at least one blob → report. Same `EaseReport` as examples.
- [ ] Example `back-zip` → step 3 immediately, red blob on the photo, title 「穿脱偏难」, who + alteration from 后拉链.
- [ ] Two features 后拉链+套头 → title 穿脱偏难, who from 后拉链, two alteration sentences, 套头’s who dropped.
- [ ] Three features → still max two alteration sentences, table order.
- [ ] Empty marks: 看难度 disabled + 「先点出拉链或扣子」.
- [ ] Step 2 → 上一步 → photo still there + 下一步 returns to step 2 with marks intact.
- [ ] New album pick after that clears marks.
- [ ] 再看一件 resets to empty step 1.
- [ ] Non-image file → toast 「请选一张照片」, stay on step 1.
- [ ] Title 28px, body 18px, buttons ≥56px, blobs ≥44px. Contrast is black-on-cream, not purple-on-dark.
- [ ] Demo script from report: 「这是后拉链，红的，改到前面。」 speakable in 20s.

## Out of scope (explicit)

Login, credits, WeChat mini-program, vision models, Fashionpedia, canvas heatmap, tailor drawings, body-ability questionnaire, brightness/camera detection, drag blobs, green “easy”, landing-page marketing section, `ImageUploader` / storage, dashboard nav item.

## Implementation order

1. `(ease)` layout (tokens + `forcedTheme` + `BrandLogo`) + empty page.
2. `rules.ts` + `mergeReport` (pure; easiest to verify).
3. `LocalImagePicker` + step 1.
4. `GarmentPhoto` + step 2 hit rules.
5. `EaseReport` + examples JSON.
6. i18n files + error toasts.
7. Manual 40s pass on a real top before polish.

## Test note

If the repo has a unit runner, add `mergeReport` cases only (empty, one hard, two mid, mixed, three rows). No e2e required for v1.

## Non-goals for this spec file

Do not implement until this draft is confirmed. Do not file a GitHub issue until confirmed.

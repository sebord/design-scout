---
name: design-scout
description: Use before designing or restyling any user interface, prototype, theme, landing page or visual direction. Researches the world's top visual design — award winners (Awwwards, FWA, CSS Design Awards, Apple Design Award, Red Dot, iF), creative-dev showcases (Three.js, GSAP, Codrops), curated galleries and leading studios — deliberately across industries rather than only the product's own category, lets the user pick benchmarks from a live screenshot board, builds layered real visual assets first, and delivers either a flagship single-page experience in a real frontend project or 3–5 production-grade direction HTMLs, verified with live screenshots and frame-by-frame motion strips. Triggers on 前端设计、界面设计、原型、主题、配色、动效、审美、设计风格、视觉方向、高级感、跨行业借鉴、顶尖设计、获奖网站、成品级、高保真、照着某个网站做、复刻、拆解参考站、landing page、UI design, visual direction, design system, restyle, prototype, theme, moodboard, high fidelity, award-winning, cross-industry, clone this site, recreate.
---

# design-scout：去看全球最好的，跨行业借，做到成品级再给人挑

> 下文路径都相对于本文件所在目录。命令里的 `$SKILL` 指本目录的绝对路径。

## 它解决什么问题

模型自己判断「好看」不可靠，而且它看不到自己做出来的画面。常见的四种失败：

1. 凭印象设计，做出来是各家产品的平均值。
2. 只在本行业里找参考。同类产品互相参照，结果谁都不出众。
3. 参考够格，做出来却只是骨架：排了版，没有配色系统、材质、动效和组件状态，看着像半成品。
4. 只做了首屏，最常用的那一屏没画，放的还是假内容。

本技能的做法：去全球顶尖的设计评选、创意开发 Showcase 和工作室作品里找参考，**刻意跨行业**；把它们为什么好拆成可以照做的技法；用产品自己的隐喻重新组合；**按场景分两条路做到成品级**，再让人用眼睛选。

## 双模式路由（开工前先选对路线）

按要做的屏幕与用户诉求二选一，不要混用同一套约束：

| 模式 | 适用场景 | 交付与技术边界 | 必读 |
|---|---|---|---|
| **旗舰单页模式（`flagship`）** | 官网首页、品牌落地页、强记忆点首屏，或用户明确要「选标杆 → 先造真资产 → 进真实工程打穿一页」 | 允许接入真实前端工程（Vite / Next.js + Three.js / R3F / GSAP / Lenis）；先看图+宿主选项控件选标杆 → 先造分层资产并确认 → 实拍并排对照至少迭代 2 轮 | `references/flagship-mode.md` |
| **多方向单文件模式（`directions`）** | 工作界面、编辑器、后台系统，或需要一次性产出 3–5 套完整设计系统横向选型 | 单文件、零外链 HTML；`index.html` 总览 + 3–5 个 `direction-x.html` 成品方向 | `references/directions-spec.md`、`references/fidelity.md` |

## 流程（通用主干 + 分流）

| 步 | 做什么 | 读什么 |
|---|---|---|
| 1 定题 | 产品类别、屏幕类型、使用时长、平台、约束、选定模式；写下这一屏的可读性底线 | `references/brief.md` |
| 2 调研 | 从顶尖评选、创意开发 Showcase、画廊和工作室里**真的打开看**参考；旗舰模式用 `scripts/scout-board.mjs` 生成图墙后让用户通过选项卡点选标杆 | `references/sources.md`、`scripts/scout-board.mjs` |
| 3 拆技法 | 挑最好的 3 到 4 个（或用户选中的标杆），用 `scripts/extract.mjs` 量参数、拆技法、写手法卡，定下产品自己的隐喻 | `references/deconstruct.md`、`scripts/extract.mjs` |
| 4 定方向 / 造资产 | **多方向模式**：定 3–5 个差别明显的方向；**旗舰模式**：先按分层规范造出真实视觉资产（背景/独立主体/贴图/字体），等用户验收过关再开写代码 | `references/dimensions.md`、`references/flagship-mode.md` |
| 5 做成品 | **多方向模式**：每个方向独立单文件 HTML + 总览页（先做 1 个验收）；**旗舰模式**：聚焦 1 个核心页面接入真实前端工程实现 | `references/fidelity.md`、`references/directions-spec.md`、`references/flagship-mode.md` |
| 6 自查 | **多方向模式**：`scripts/audit.mjs` + 双宽截图 + `motion.mjs`；**旗舰模式**：启真实服务跑 `scripts/audit-live.mjs --ref` + `motion.mjs --scroll`，对照标杆肉眼挑刺精修至少 2 轮 | `scripts/audit.mjs`、`scripts/audit-live.mjs`、`scripts/motion.mjs` |
| 7 让人选 / 验收 | 展示真实截图与帧序列图，由用户定夺或继续调优；不替用户宣布好看 | |
| 8 定稿 | 把选中的方向或旗舰成品样式系统写成可复用设计规范 | `references/dimensions.md`、`references/fidelity.md` |

## 十条硬规则

1. **参考必须顶尖，而且要跨行业。** 至少三分之二来自顶尖评选（年度、月度、当日最佳）、创意开发 Showcase 或公认的顶尖工作室，至少覆盖 3 个行业。同类产品只用来核对可用性，不当视觉参考。看了觉得「一般」的，不管多对口都剔除。
2. **看过才算调研。** 有浏览器或截图工具就用；没有就读页面内容，并在交付里明说「没有看到画面」。不许凭记忆描述一个网站长什么样。
3. **借技法，不借外观。** 拿走「它是怎么做出来的」，不拿它的素材、插画、字标、文案和整体长相。
4. **找到产品自己的隐喻。** 每个方向都要说清：用户在什么东西上工作，智能体或主形象在这个世界里像什么。只是好看、说不出对应什么功能的元素，就是装饰。
5. **每个方向做到成品级，而且不能有塑料感。** 必须有主视觉、完整的颜色和字体系统、材质与光影、成套的动效编排、带全部状态的组件套件（多方向模式）或真实分级视觉资产（旗舰模式）；至少一样真实素材（扫描、摄影、渲染、生图或真正的物理模拟），展示字使用开源字体；毛玻璃和发光要克制。标准见 `references/fidelity.md` 与 `references/flagship-mode.md`。
6. **守住屏幕类型的底线。** 工作界面里的正文仍要守行宽、字号和对比度；底线之外的布局、隐喻、颜色、动效都可以推翻。
7. **方向之间要拉开。** 任意两个方向至少在三个维度上不同，不能只是换个颜色。
8. **按模式选交付载体，不搞半成品。** 多方向横向选型用单文件、零外部资源的 HTML 交付；旗舰单页模式直接接入真实前端工程与外部创意开发库，但必须跑真实本地服务并用实拍截图与动效帧序列验收。
9. **不自己宣布好看。** 能算的用脚本算；动效要逐帧录下来自己先看；好不好看由人判断。
10. **来路清楚，不做副本。** 字体只用开源可商用的；图片自己画或用明确可商用的。照着某个站做时，成品要过差异自查，并请人确认不会被认成那个站。

## 检查脚本

```bash
node $SKILL/scripts/audit.mjs <总览页或方向文件.html>
```

- **总览页**：查定题、方向数量（3 到 5 个，可以是页内的 section，也可以是链到方向文件的链接）、调研来源（至少 10 个网址）、占位文字、外部资源。
- **方向文件**（`<html data-direction-file="a">`）：查主屏和第二屏、正文对比度、主视觉、组件页和组件数量、空/加载/出错状态、颜色变量数量、字号层级、动效时长和缓动、关键帧数量、悬停/按下/焦点/禁用状态、减少动效的替代、WebGL 或 Canvas 的退路；塑料感检查（真实素材和许可、嵌入字体、毛玻璃不超过 4 处、发光投影不超过 6 层）。

只依赖 Node 18 以上的标准库。完成度检查只能证明「该有的都有」，证明不了好看。

下面五个脚本需要 Playwright（`scout-board.mjs`、`extract.mjs`、`diffcheck.mjs`、`motion.mjs`、`audit-live.mjs`）：

```bash
node $SKILL/scripts/scout-board.mjs --out <目录> <网址1> <网址2> ...             # 批量打开顶尖参考站，生成图墙 board.png 与 board.json
node $SKILL/scripts/extract.mjs <网址> --out <目录>                              # 量参考站的颜色、字体、字号、Canvas 占比、媒体/3D 资源与库
node $SKILL/scripts/diffcheck.mjs <参考站 report.json> <我们的 report.json>     # 差异自查：主要颜色、字体、文字是不是和参考站太像
node $SKILL/scripts/motion.mjs <文件或网址> --click <选择器> --out <目录>         # 点击触发并逐帧录动效，拼成帧序列图
node $SKILL/scripts/motion.mjs <文件或网址> --scroll auto --out <目录>           # 滚动驱动逐帧录屏，检查滚动叙事节奏
node $SKILL/scripts/audit-live.mjs <http://localhost:...|本地html> --out <目录> [--ref <标杆图.png>]  # 真实运行工程验收：报错/破图/双宽溢出/资产与并排标杆对比图
```

`scout-board.mjs` 与 `extract.mjs` 不下载对方的素材；遇到防机器人页面会停下并如实标出，不要设法绕过。

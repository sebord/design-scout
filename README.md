# design-scout · 跨行业看最好的，做到成品级再给人挑

给 AI 代理用的技能：做界面设计之前，先去全球顶尖的设计作品里跨行业找参考，拆出它们为什么好，再用产品自己的隐喻做出几个成品级的方向，让人看着选。

English: a skill for AI agents doing UI design. It researches the world's top visual design across industries — award winners, curated galleries and leading studios — deconstructs the techniques that make them exceptional, finds the product's own metaphor, and builds 3–5 clearly different directions to a finished, production-grade standard (signature visual, color and type system, material, choreographed motion, a complete component kit with states, real content), so a human picks by looking.

## 它解决什么

模型自己判断「好看」不可靠，而且它看不到自己做出来的画面。常见的四种失败：

1. 凭印象设计，做出来是各家产品的平均值。
2. 只在本行业里找参考。同类产品互相参照，结果谁都不出众。
3. 参考够格，做出来却只是骨架：排了版，没有配色系统、材质、动效和组件状态，看着像半成品。
4. 只做了首屏，最常用的那一屏没画，放的还是假内容。

本技能现在支持**双模式**：

- **旗舰单页模式（`flagship`）**：聚焦 1 个核心页面（官网首页、品牌体验页等），先用 `scout-board.mjs` 实拍图墙并由用户通过选项卡片选定标杆，再先造分层真实视觉资产（背景/独立主体/贴图/字体）并确认，最后接入真实前端工程（Vite / Next.js + Three.js / R3F / GSAP / Lenis）用 `audit-live.mjs` 与 `motion.mjs --scroll` 对照标杆迭代至少 2 轮。
- **多方向单文件模式（`directions`）**：适合工作界面或设计系统选型，保留原八步流程：定题、调研、拆技法、找隐喻定方向、做成品（单文件 HTML）、自查、让人选、定稿。重点是四条：

- **参考要顶尖，要跨行业。**至少三分之二来自 Awwwards、FWA、CSS Design Awards、Apple Design Award、红点、iF 这类评选，或者公认的顶尖工作室，至少覆盖 3 个行业；看了觉得一般的直接剔除。
- **借技法，不借外观。**每个方向都要有产品自己的隐喻。
- **做到成品级，不要塑料感。**主视觉、颜色和字体系统、材质与光影、动效编排、带全部状态的组件套件、真实内容，一样都不能少；至少一样真实素材，展示字嵌入开源字体，毛玻璃和发光要克制。一个方向一个单文件 HTML，加一个总览页；先做一个给人验收质量，再铺开其余的。
- **守住屏幕类型的底线。**工作界面的正文要守可读性，其余都可以推翻。

## 照着某个网站做

用户点名「照着这个站做」时，技能不做副本，而是走拆解流程：量出对方的配色、字号、间距和动效，拆出技法，写成手法卡，再用自己产品的隐喻从零重建，最后做差异自查。理由有两个：别人的代码、素材和文案有著作权，外观做到能被认错还可能构成不正当竞争；而且副本永远是别人的风格。详见 `skills/design-scout/references/deconstruct.md`。

## 安装

```bash
git clone https://github.com/sebord/design-scout.git
cd design-scout
node scripts/install.mjs            # 自动装进本机已有的 Claude Code / Codex / Cursor / Gemini 技能目录
node scripts/install.mjs --dry-run  # 只看会做什么
```

默认建链接，改源码立刻生效；加 `--mode copy` 改为复制。需要 Node 18 以上。

想让代理每次聊设计都先加载，把 `rules/AGENTS.md` 的内容贴进对应工具的全局规则文件。

## 怎么用

对代理说：「用 design-scout 给这个产品的写作页出几个设计方向。」

代理会先问清或推断产品类别、屏幕类型和底线，然后联网找顶尖参考，最后交付一个目录：`index.html` 总览，加上每个方向一个 `direction-x.html` 成品。

```bash
node skills/design-scout/scripts/scout-board.mjs --out board https://threejs.org https://landonorris.com  # 批量实拍顶尖站，生成图墙 board.png（需要 Playwright）
node skills/design-scout/scripts/audit.mjs index.html          # 多方向总览页：定题、方向数量、至少 10 个来源、占位文字、外部资源
node skills/design-scout/scripts/audit.mjs direction-a.html    # 多方向文件：完成度检查（主视觉、组件页、状态、颜色变量、字号、动效、交互状态……）
node skills/design-scout/scripts/audit-live.mjs http://localhost:5173 --out live --ref board/shot-01.png  # 旗舰模式真实运行工程验收与并排对照（需要 Playwright）
node skills/design-scout/scripts/motion.mjs direction-a.html --click '#ritual' --out frames   # 逐帧录动效，拼成一张帧序列图（需要 Playwright）
node skills/design-scout/scripts/motion.mjs http://localhost:5173 --scroll auto --out scroll  # 滚动驱动逐帧录屏（需要 Playwright）
node skills/design-scout/scripts/extract.mjs https://example.com --out ref                   # 量参考站的设计参数、Canvas 占比与媒体资源（需要 Playwright）
node skills/design-scout/scripts/diffcheck.mjs ref/report.json ours/report.json             # 差异自查
```

## 目录

```
skills/design-scout/
  SKILL.md                        入口：八步流程和十条硬规则
  references/brief.md             定题：产品类别、五种屏幕类型和各自的底线
  references/sources.md           去哪找顶尖参考（含创意开发 Showcase 与新生代工作室），怎么筛，怎么记
  references/flagship-mode.md     旗舰单页模式：图墙选标杆、先造分层资产、真实工程实拍迭代三道门禁
  references/deconstruct.md       拆技法；照着某个站做时的重建流程
  references/dimensions.md        一个好设计由哪 19 个维度决定
  references/fidelity.md          成品级标准：骨架感和塑料感的症状、每个方向必须有的十三样东西
  references/directions-spec.md   总览页和方向文件怎么组织
  templates/directions.html       总览页模板
  templates/direction.html        方向文件模板（结构和全部检查标记）
  scripts/scout-board.mjs         批量实拍顶尖参考站并生成标杆图墙（需要 Playwright）
  scripts/audit.mjs               多方向单文件检查脚本入口（audit-lib.mjs、audit-fidelity.mjs）
  scripts/audit-live.mjs          旗舰模式真实运行工程验收与并排标杆对比脚本（需要 Playwright）
  scripts/motion.mjs              点击或滚动驱动逐帧录动效（需要 Playwright）
  scripts/extract.mjs             量参考站的设计参数、Canvas 占比与媒体/3D 资源（需要 Playwright）
  scripts/diffcheck.mjs           差异自查
rules/AGENTS.md                   可选的常驻规则
scripts/install.mjs               安装脚本
```

## 局限

- 代理需要能联网，最好能截图。不能截图时它只能读页面内容，会在交付里说明。
- 完成度检查只能证明「该有的都有」，证明不了好看；方向之间是不是真的拉开了也要靠人看。
- 有些顶尖站有防机器人页面，脚本会停下，不会设法绕过。
- `references/sources.md` 里的网站名单会变，以实际能打开的为准。

## 许可

MIT

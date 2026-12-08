---
name: design-scout
description: Use before designing or restyling any user interface, prototype, theme, landing page or visual direction. Researches the world's top visual design — award winners (Awwwards, FWA, CSS Design Awards, Apple Design Award, Red Dot, iF), curated galleries and leading studios — deliberately across industries rather than only the product's own category, deconstructs the techniques that make them exceptional (shaders, material and light, typography, motion choreography, components), finds the product's own metaphor, and builds 3–5 clearly different directions to a finished, production-grade standard (signature visual, full color and type system, material, choreographed motion, a complete component kit with states, real content), so a human picks by looking. Also use when asked to imitate or clone a specific site: it deconstructs, rebuilds from scratch and checks the result is not a copy. Triggers on 前端设计、界面设计、原型、主题、配色、动效、审美、设计风格、视觉方向、高级感、跨行业借鉴、顶尖设计、获奖网站、成品级、高保真、照着某个网站做、复刻、拆解参考站、landing page、UI design, visual direction, design system, restyle, prototype, theme, moodboard, high fidelity, award-winning, cross-industry, clone this site, recreate.
---

# design-scout：去看全球最好的，跨行业借，做到成品级再给人挑

> 下文路径都相对于本文件所在目录。命令里的 `$SKILL` 指本目录的绝对路径。

## 它解决什么问题

模型自己判断「好看」不可靠，而且它看不到自己做出来的画面。常见的四种失败：

1. 凭印象设计，做出来是各家产品的平均值。
2. 只在本行业里找参考。同类产品互相参照，结果谁都不出众。
3. 参考够格，做出来却只是骨架：排了版，没有配色系统、材质、动效和组件状态，看着像半成品。
4. 只做了首屏，最常用的那一屏没画，放的还是假内容。

本技能的做法：去全球顶尖的设计评选和工作室作品里找参考，**刻意跨行业**；把它们为什么好拆成可以照做的技法；用产品自己的隐喻重新组合；每个方向都做到**成品级**，再让人用眼睛选。

## 流程

| 步 | 做什么 | 读什么 |
|---|---|---|
| 1 定题 | 产品类别、屏幕类型、使用时长、平台、约束；写下这一屏的可读性底线 | `references/brief.md` |
| 2 调研 | 从顶尖评选、精选画廊和公认工作室里**真的打开看**至少 10 个，覆盖至少 3 个行业 | `references/sources.md`、`scripts/extract.mjs` |
| 3 拆技法 | 挑最好的 3 到 4 个，量参数、拆技法、写手法卡 | `references/deconstruct.md` |
| 4 找隐喻、定方向 | 用产品自己的隐喻重组手法，定 3 到 5 个差别明显的方向 | `references/dimensions.md` |
| 5 做成品 | 每个方向一个独立的高保真文件，再加一个总览页；先做 1 个给人验收质量，通过后再做其余的 | `references/fidelity.md`、`references/directions-spec.md`、`templates/` |
| 6 自查 | 跑检查脚本；1440 和 390 两个宽度截图；把每个动效逐帧录下来自己先看 | `scripts/audit.mjs`、`scripts/motion.mjs` |
| 7 让人选 | 用户选一个或混搭；不替用户选 | |
| 8 定稿 | 把选中的方向写成设计规范 | `references/dimensions.md`、`references/fidelity.md` |

## 十条硬规则

1. **参考必须顶尖，而且要跨行业。** 至少三分之二来自顶尖评选（年度、月度、当日最佳）或公认的顶尖工作室，至少覆盖 3 个行业。同类产品只用来核对可用性，不当视觉参考。看了觉得「一般」的，不管多对口都剔除。
2. **看过才算调研。** 有浏览器或截图工具就用；没有就读页面内容，并在交付里明说「没有看到画面」。不许凭记忆描述一个网站长什么样。
3. **借技法，不借外观。** 拿走「它是怎么做出来的」，不拿它的素材、插画、字标、文案和整体长相。
4. **找到产品自己的隐喻。** 每个方向都要说清：用户在什么东西上工作，智能体或主形象在这个世界里像什么。只是好看、说不出对应什么功能的元素，就是装饰。
5. **每个方向做到成品级，而且不能有塑料感。** 必须有主视觉、完整的颜色和字体系统、材质与光影、成套的动效编排、带全部状态的组件套件，以及最常用那一屏的真实内容；至少一样真实素材（扫描、摄影、渲染、生图或真正的物理模拟），展示字嵌入开源字体；毛玻璃和发光要克制。标准见 `references/fidelity.md`。只排了版的不算一个方向。
6. **守住屏幕类型的底线。** 工作界面里的正文仍要守行宽、字号和对比度；底线之外的布局、隐喻、颜色、动效都可以推翻。
7. **方向之间要拉开。** 任意两个方向至少在三个维度上不同，不能只是换个颜色。
8. **用 HTML 给人看。** 单文件、不引用外部资源，双击就能打开；一个方向一个文件，再加一个总览页。
9. **不自己宣布好看。** 能算的用脚本算；动效要逐帧录下来自己先看；好不好看由人判断。
10. **来路清楚，不做副本。** 字体只用开源可商用的；图片自己画或用明确可商用的。照着某个站做时，成品要过差异自查，并请人确认不会被认成那个站。

## 检查脚本

```bash
node $SKILL/scripts/audit.mjs <总览页或方向文件.html>
```

- **总览页**：查定题、方向数量（3 到 5 个，可以是页内的 section，也可以是链到方向文件的链接）、调研来源（至少 10 个网址）、占位文字、外部资源。
- **方向文件**（`<html data-direction-file="a">`）：查主屏和第二屏、正文对比度、主视觉、组件页和组件数量、空/加载/出错状态、颜色变量数量、字号层级、动效时长和缓动、关键帧数量、悬停/按下/焦点/禁用状态、减少动效的替代、WebGL 或 Canvas 的退路；塑料感检查（真实素材和许可、嵌入字体、毛玻璃不超过 4 处、发光投影不超过 6 层）。

只依赖 Node 18 以上的标准库。完成度检查只能证明「该有的都有」，证明不了好看。

下面三个脚本需要 Playwright：

```bash
node $SKILL/scripts/extract.mjs <网址> --out <目录>                  # 量参考站的颜色、字体、字号、间距、圆角、阴影、动效、用到的库，截三个宽度的图
node $SKILL/scripts/diffcheck.mjs <参考站 report.json> <我们的 report.json>   # 主要颜色、主要字体、文字是不是和参考站太像
node $SKILL/scripts/motion.mjs <文件或网址> --click <选择器> --out <目录>      # 点一下，按时间逐帧截图，拼成一张帧序列图
```

`extract.mjs` 不下载对方的素材；遇到防机器人页面会停下报错，不要设法绕过。

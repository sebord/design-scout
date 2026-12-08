---
name: design-scout
description: Use before designing or restyling any user interface, prototype, theme, landing page or visual direction. Researches real, well-regarded products and sites that match the product category AND the screen type, extracts what makes them work across layout, typography, color, motion, components, material/3D and more, then presents 3–5 clearly different directions as one self-contained HTML file showing the product's most-used screen with real content, so a human picks by looking instead of reading descriptions. Also use when asked to imitate or clone a specific site: it deconstructs the techniques, finds the product's own metaphor, rebuilds from scratch and checks the result is not a copy. Triggers on 前端设计、界面设计、原型、主题、配色、动效、审美、设计风格、视觉方向、高级感、照着某个网站做、复刻、拆解参考站、landing page、UI design, visual direction, design system, restyle, prototype, theme, moodboard, clone this site, recreate.
---

# design-scout：先看好的，再给人挑

> 下文路径都相对于本文件所在目录。命令里的 `$SKILL` 指本目录的绝对路径。

## 它解决什么问题

模型自己判断「好看」不可靠，而且它看不到自己做出来的画面。常见的三种失败：

1. 凭印象设计，做出来是各家产品的平均值。
2. 参考找错了类别：拿获奖的展示型网站，去指导一个每天要用几小时的工具。
3. 只做了首屏，最常用的那一屏没画，放的还是假内容。

本技能的做法：先去看和这个产品**同一类别、同一种屏幕**的好作品，把看到的整理成几个差别明显的方向，用真实内容画出来，让人用眼睛选。

## 流程

| 步 | 做什么 | 读什么 |
|---|---|---|
| 1 定题 | 弄清产品类别、要设计的屏幕属于哪一类、用户一次用多久、平台、已有的品牌约束 | `references/brief.md` |
| 2 调研 | 找至少 6 个对口的参考，**真的打开看**，记下网址、看到了什么、值得学的手法 | `references/sources.md` |
| 2b 拆解（用户点名照着某个站做时） | 量参数、拆技法、写手法卡、找自己的隐喻、从零重建、差异自查 | `references/deconstruct.md`、`scripts/extract.mjs`、`scripts/diffcheck.mjs` |
| 3 提炼 | 按维度表整理：好作品的共同点是什么，它们之间的分歧在哪 | `references/dimensions.md` |
| 4 出方向 | 做 3 到 5 个差别明显的方向，放进一个 HTML 文件 | `references/directions-spec.md`、`templates/directions.html` |
| 5 自查 | 跑检查脚本；能截图就截图看 | `scripts/audit.mjs` |
| 6 让人选 | 用户选一个或混搭；不替用户选 | |
| 7 定稿 | 把选中的方向写成设计规范：颜色、字体、间距、动效参数、组件清单 | `references/dimensions.md` |

## 九条硬规则

1. **参考必须对口。** 类别和屏幕类型都要对得上。展示型网站的手法不能直接搬到工作界面上。
2. **看过才算调研。** 有浏览器或截图工具就用；没有就读页面内容，并在交付里明说「没有看到画面」。不许凭记忆描述一个网站长什么样。
3. **只学手法，不搬东西。** 不复制别人的素材、插画、字标和文案。
4. **每个方向都要画最常用的那一屏，并放真实内容。** 不许只有首屏，不许用占位文字。
5. **方向之间要拉开。** 任意两个方向至少在三个维度上不同，不能只是换个颜色。
6. **用 HTML 给人看。** 单文件、不引用外部资源，双击就能打开。不用纯文字描述风格。
7. **不自己宣布好看。** 可读性、对比度这类能算的，用脚本算；好不好看由人判断。
8. **字体和图片要来路清楚。** 只用开源可商用的字体；图片自己画或用明确可商用的。
9. **照着某个站做，也不做它的副本。** 拿走手法，换成自己的隐喻、主形象、配色和字体，代码从零写；成品要过差异自查，并请人确认不会被认成那个站。

## 检查脚本

```bash
node $SKILL/scripts/audit.mjs <directions.html>
```

它检查：有没有外部资源、方向数量是不是 3 到 5 个、每个方向有没有最常用的那一屏和第二屏、正文和背景的对比度、有没有占位文字、有没有列出调研来源、有动效时有没有照顾「减少动态效果」的系统设置。只依赖 Node 18 以上的标准库。

脚本查不了好不好看，也查不了方向之间是不是真的拉开了。这两样靠截图和人。

拆解参考站用的两个脚本（需要 Playwright）：

```bash
node $SKILL/scripts/extract.mjs <网址> --out <目录>                  # 量颜色、字体、字号、间距、圆角、阴影、动效、用到的库，并截三个宽度的图
node $SKILL/scripts/diffcheck.mjs <参考站 report.json> <我们的 report.json>   # 主要颜色、主要字体、文字是不是和参考站太像
```

`extract.mjs` 不下载对方的素材；遇到防机器人页面会停下报错，不要设法绕过。

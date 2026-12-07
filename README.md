# design-scout · 先看好的，再给人挑

给 AI 代理用的技能：做界面设计之前，先去看对口的好作品，再把几个方向画出来让人选。

English: a skill for AI agents doing UI design. It researches well-regarded references that match both the product category and the screen type, extracts what makes them work, and presents 3–5 clearly different directions as one self-contained HTML file showing the product's most-used screen with real content.

## 它解决什么

模型自己判断「好看」不可靠，而且它看不到自己做出来的画面。常见的三种失败：

1. 凭印象设计，做出来是各家产品的平均值。
2. 参考找错了类别：拿获奖的展示型网站，去指导一个每天要用几小时的工具。
3. 只做了首屏，最常用的那一屏没画，放的还是假内容。

本技能规定了七步：定题、调研、提炼、出方向、自查、让人选、定稿。重点是三条：参考要对口；每个方向都画最常用的那一屏并放真实内容；用 HTML 给人看，不用文字描述风格。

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

代理会先问清或推断产品类别和屏幕类型，然后联网找参考，最后交付一个 HTML 文件。检查脚本可以单独跑：

```bash
node skills/design-scout/scripts/audit.mjs directions.html
```

它检查：有没有外部资源、方向数量、每个方向有没有最常用的那一屏和第二屏、正文对比度、占位文字、调研来源、有动效时有没有照顾「减少动态效果」设置。

## 目录

```
skills/design-scout/
  SKILL.md                        入口：七步流程和八条硬规则
  references/brief.md             定题：产品类别和五种屏幕类型
  references/sources.md           按屏幕类型去哪找参考，每个参考记什么
  references/dimensions.md        一个好设计由哪 19 个维度决定
  references/directions-spec.md   方向 HTML 的内容和技术要求
  templates/directions.html       可以直接改的模板（自带一个例子）
  scripts/audit.mjs               检查脚本
rules/AGENTS.md                   可选的常驻规则
scripts/install.mjs               安装脚本
```

## 局限

- 代理需要能联网，最好能截图。不能截图时它只能读页面内容，会在交付里说明。
- 检查脚本查不了好不好看，也查不了方向之间是不是真的拉开了。这两样靠人看。
- `references/sources.md` 里的网站名单会变，以实际能打开的为准。

## 许可

MIT

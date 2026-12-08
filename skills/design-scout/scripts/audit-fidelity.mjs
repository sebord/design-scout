// design-scout 方向文件的完成度检查，对应 references/fidelity.md 第二、三节。
// 这些检查只能证明「该有的都有」，证明不了好看。
import { commonChecks, contrastChecks, readTokens, styleText, visibleText } from './audit-lib.mjs';

const MIN_PRIMARY_TEXT_CHARS = 300;
const MIN_COLOR_TOKENS = 16;
const MIN_FONT_SIZES = 6;
const MIN_DURATIONS = 3;
const MIN_EASINGS = 2;
const MIN_KEYFRAMES = 4;
const MIN_SHADOWS = 3;
const MIN_COMPONENTS = 8;
const REQUIRED_STATES = ['empty', 'loading', 'error'];
const MAX_BACKDROP_FILTERS = 4;
const MAX_GLOW_LAYERS = 6;
const GLOW_MIN_BLUR_PX = 8;
const COLOR_VALUE = /^(#[0-9a-f]{3,8}\b|(rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color-mix|color)\()/i;

function distinct(values) {
  return new Set(values.map((value) => value.replace(/\s+/g, ' ').trim())).size;
}

function screenChecks(html) {
  const results = [];
  for (const [screen, label] of [['primary', '最常用的那一屏'], ['secondary', '第二屏'], ['components', '组件页']]) {
    results.push([new RegExp(`data-screen=["']${screen}["']`).test(html), `有${label}（data-screen="${screen}"）`]);
  }
  const primary = /data-screen=["']primary["'][^>]*>([\s\S]*?)data-screen=["'](secondary|components)["']/.exec(html);
  if (primary) {
    const length = visibleText(primary[1]).length;
    results.push([length >= MIN_PRIMARY_TEXT_CHARS, `最常用那一屏有 ${length} 个字的真实内容（至少 ${MIN_PRIMARY_TEXT_CHARS}）`]);
  }
  const components = distinct([...html.matchAll(/data-component=["']([^"']+)["']/g)].map((m) => m[1]));
  results.push([components >= MIN_COMPONENTS, `组件页有 ${components} 种组件（至少 ${MIN_COMPONENTS}，data-component）`]);
  for (const state of REQUIRED_STATES) {
    results.push([new RegExp(`data-state=["']${state}["']`).test(html), `画了「${state}」状态（data-state="${state}"）`]);
  }
  results.push([/data-spec\b/.test(html), '有规范小结（data-spec）']);
  return results;
}

function signatureChecks(html) {
  const results = [[/data-signature\b/.test(html), '有主视觉（data-signature）']];
  if (/getContext\(/.test(html)) {
    results.push([/data-fallback\b/.test(html), '用了 Canvas 或 WebGL，并准备了不支持时的退路（data-fallback）']);
    results.push([/visibilitychange|IntersectionObserver/.test(html), '页面不可见时暂停渲染（visibilitychange 或 IntersectionObserver）']);
  }
  return results;
}

function tokenChecks(css) {
  const root = readTokens(css, ':root');
  const results = contrastChecks(root, ':root 变量');
  const allTokens = [...css.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/gi)];
  const colorTokens = distinct(allTokens.filter(([, , value]) => COLOR_VALUE.test(value.trim())).map(([, name]) => name));
  results.push([colorTokens >= MIN_COLOR_TOKENS, `颜色变量 ${colorTokens} 个（至少 ${MIN_COLOR_TOKENS}：底 3 层、字 3 档、线 2 档、强调色变化、语义色）`]);
  const sizes = [
    ...[...css.matchAll(/font-size\s*:\s*([^;}]+)/gi)].map((m) => m[1]),
    ...[...css.matchAll(/font\s*:[^;}]*?(\d*\.?\d+(?:px|rem|em))\s*(?:\/|\s)/gi)].map((m) => m[1]),
    ...allTokens.filter(([, name]) => /^(fs|font-size|text)-/.test(name)).map(([, , value]) => value),
  ];
  const sizeCount = distinct(sizes.filter((value) => !/^var\(/.test(value.trim())));
  results.push([sizeCount >= MIN_FONT_SIZES, `字号 ${sizeCount} 档（至少 ${MIN_FONT_SIZES}）`]);
  const shadows = [
    ...[...css.matchAll(/box-shadow\s*:\s*([^;}]+)/gi)].map((m) => m[1]),
    ...allTokens.filter(([, name]) => /(^|-)(sh|shadow|elev|elevation)(-|$)/.test(name)).map(([, , value]) => value),
  ].filter((value) => !/^(none|var\()/.test(value.trim()));
  results.push([distinct(shadows) >= MIN_SHADOWS, `阴影 ${distinct(shadows)} 种（至少 ${MIN_SHADOWS} 档）`]);
  return results;
}

function motionChecks(html, css) {
  const motionText = [
    ...[...css.matchAll(/(transition|animation)(-duration)?\s*:\s*([^;}]+)/gi)].map((m) => m[3]),
    ...[...css.matchAll(/--[a-z0-9-]*(dur|duration|time|speed)[a-z0-9-]*\s*:\s*([^;]+);/gi)].map((m) => m[2]),
  ].join(' ');
  const durations = distinct([...motionText.matchAll(/\b(\d*\.?\d+)(ms|s)\b/g)].map((m) => (m[2] === 's' ? Number(m[1]) * 1000 : Number(m[1])).toString()));
  const easings = distinct([...css.matchAll(/(cubic-bezier|linear|steps)\([^)]*\)/gi)].map((m) => m[0]));
  const keyframes = (css.match(/@keyframes\s+[\w-]+/g) ?? []).length;
  const results = [
    [durations >= MIN_DURATIONS, `动效时长 ${durations} 档（至少 ${MIN_DURATIONS}）`],
    [easings >= MIN_EASINGS, `自定义缓动 ${easings} 条（至少 ${MIN_EASINGS}，cubic-bezier 或 linear()）`],
    [keyframes >= MIN_KEYFRAMES, `关键帧动画 ${keyframes} 个（至少 ${MIN_KEYFRAMES}）`],
  ];
  for (const [pattern, label] of [[/:hover/, '悬停'], [/:active/, '按下'], [/:focus-visible/, '键盘焦点'], [/:disabled|\[disabled\]|aria-disabled/, '禁用']]) {
    results.push([pattern.test(css), `组件有「${label}」状态的样式`]);
  }
  results.push([/aria-busy|is-loading|data-loading|\.loading\b/.test(html), '组件有「加载中」状态（aria-busy 或 loading 类名）']);
  return results;
}

// 把一条 shadow 的值按顶层逗号拆成多层（括号里的逗号不拆）。
function shadowLayers(value) {
  const layers = [];
  let depth = 0;
  let current = '';
  for (const ch of value) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === ',' && depth === 0) {
      layers.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  layers.push(current);
  return layers;
}

// 塑料感检查，对应 references/fidelity.md 第二节：真实素材、嵌入字体、毛玻璃和发光的用量。
function materialChecks(html, css) {
  const materials = [...html.matchAll(/data-material=["']([^"']+)["']/g)].map((m) => m[1].trim()).filter(Boolean);
  const results = [[materials.length > 0, `有真实素材并写了来源和许可（data-material，${materials.length} 处）`]];
  results.push([/@font-face\s*\{[^}]*src\s*:[^}]*url\(\s*["']?data:/i.test(css), '展示字嵌入了开源字体（@font-face 的 src 用 data:）']);
  const backdrops = (css.match(/(^|[^-])backdrop-filter\s*:/g) ?? []).length;
  results.push([backdrops <= MAX_BACKDROP_FILTERS, `毛玻璃 ${backdrops} 处（最多 ${MAX_BACKDROP_FILTERS}）`]);
  const shadowValues = [...css.matchAll(/(box-shadow|text-shadow|--[a-z0-9-]*(?:glow|shadow|sh)[a-z0-9-]*)\s*:\s*([^;}]+)/gi)].map((m) => m[2]);
  const glows = shadowValues.flatMap(shadowLayers).filter((layer) => {
    const match = /^\s*(?:inset\s+)?0(?:px)?\s+0(?:px)?\s+(\d+(?:\.\d+)?)px/.exec(layer);
    return match && Number(match[1]) >= GLOW_MIN_BLUR_PX;
  }).length;
  results.push([glows <= MAX_GLOW_LAYERS, `零偏移的发光投影 ${glows} 层（最多 ${MAX_GLOW_LAYERS}）`]);
  return results;
}

export function auditDirectionFile(html, id) {
  const css = styleText(html);
  return [
    [true, `方向文件 ${id}（按 references/fidelity.md 检查完成度）`],
    ...commonChecks(html),
    ...screenChecks(html),
    ...signatureChecks(html),
    ...tokenChecks(css),
    ...motionChecks(html, css),
    ...materialChecks(html, css),
  ];
}

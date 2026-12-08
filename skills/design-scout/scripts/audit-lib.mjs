// design-scout 检查脚本的公共部分：文本提取、颜色和对比度、通用的文档检查。只依赖 Node 标准库。

export const MIN_TEXT_CONTRAST = 4.5;
export const MIN_MUTED_CONTRAST = 3;

const PLACEHOLDER_PATTERN = /lorem ipsum|占位|示例文字|这里是(标题|正文|内容)|待填写/i;
const EXTERNAL_RESOURCE_PATTERNS = [
  /<(script|img|video|audio|source|iframe)\b[^>]*\bsrc\s*=\s*["']https?:\/\//i,
  /<link\b[^>]*\bhref\s*=\s*["']https?:\/\//i,
  /@import\s+(url\()?\s*["']?https?:\/\//i,
  /url\(\s*["']?https?:\/\//i,
];

export function stripInvisible(html) {
  return html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '');
}

export function visibleText(html) {
  return stripInvisible(html).replace(/<[^>]+>/g, '').replace(/\s+/g, '');
}

export function styleText(html) {
  return [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]).join('\n');
}

export function parseHexColor(value) {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  if (!match) return null;
  const hex = match[1].length === 3 ? match[1].split('').map((c) => c + c).join('') : match[1];
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

function relativeLuminance(rgb) {
  const [r, g, b] = rgb.map((channel) => {
    const v = channel / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(colorA, colorB) {
  const [light, dark] = [relativeLuminance(colorA), relativeLuminance(colorB)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

// 读出某个选择器的样式块里的 CSS 变量；同一个选择器出现多次时合并。
export function readTokens(css, selectorPattern) {
  const tokens = {};
  const blocks = css.matchAll(new RegExp(`${selectorPattern}\\s*\\{([^}]*)\\}`, 'g'));
  for (const block of blocks) {
    for (const match of block[1].matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/gi)) tokens[match[1]] = match[2].trim();
  }
  return tokens;
}

// 正文和次要文字的对比度。tokens 里要有十六进制的 --bg、--ink，可选 --muted。
export function contrastChecks(tokens, label) {
  const background = tokens.bg && parseHexColor(tokens.bg);
  const ink = tokens.ink && parseHexColor(tokens.ink);
  if (!background || !ink) {
    return [[false, `${label}：要定义十六进制的 --bg 和 --ink 变量`]];
  }
  const results = [];
  const textContrast = contrastRatio(background, ink);
  results.push([textContrast >= MIN_TEXT_CONTRAST, `${label}：正文对比度 ${textContrast.toFixed(1)}（至少 ${MIN_TEXT_CONTRAST}）`]);
  const muted = tokens.muted && parseHexColor(tokens.muted);
  if (muted) {
    const mutedContrast = contrastRatio(background, muted);
    results.push([mutedContrast >= MIN_MUTED_CONTRAST, `${label}：次要文字对比度 ${mutedContrast.toFixed(1)}（至少 ${MIN_MUTED_CONTRAST}）`]);
  }
  return results;
}

export function hasPlaceholderText(text) {
  return PLACEHOLDER_PATTERN.exec(String(text ?? ''));
}

// 每个文件都要过的检查：模板标记、viewport、外部资源、占位文字、减少动效。
export function commonChecks(html) {
  const results = [];
  results.push([!/name=["']design-scout-template["']/.test(html), '已经换成本产品的内容（删掉 design-scout-template 这个标记）']);
  results.push([/<meta[^>]+name=["']viewport["']/i.test(html), '有 viewport 设置，手机上能看']);
  const external = EXTERNAL_RESOURCE_PATTERNS.find((pattern) => pattern.test(html));
  results.push([!external, external ? `不引用外部资源（命中 ${external}）` : '不引用外部资源']);
  const placeholder = hasPlaceholderText(stripInvisible(html).replace(/<[^>]+>/g, ' '));
  results.push([!placeholder, placeholder ? `没有占位文字（发现「${placeholder[0]}」）` : '没有占位文字']);
  const hasMotion = /@keyframes|transition\s*:|animation\s*:/.test(html);
  if (hasMotion) results.push([/prefers-reduced-motion/.test(html), '有动效，并照顾了「减少动态效果」的系统设置']);
  return results;
}

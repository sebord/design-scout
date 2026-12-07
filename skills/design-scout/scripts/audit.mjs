#!/usr/bin/env node
// design-scout 检查脚本：检查「方向」HTML 是否符合 references/directions-spec.md 里能用程序判断的部分。
// 只依赖 Node 标准库。用法：node audit.mjs <directions.html>
import { readFileSync } from 'node:fs';

const MIN_DIRECTIONS = 3;
const MAX_DIRECTIONS = 5;
const MIN_PRIMARY_TEXT_CHARS = 200;
const MIN_SOURCE_LINKS = 6;
const MIN_TEXT_CONTRAST = 4.5;
const MIN_MUTED_CONTRAST = 3;
const PLACEHOLDER_PATTERN = /lorem ipsum|占位|示例文字|这里是(标题|正文|内容)|待填写/i;
const EXTERNAL_RESOURCE_PATTERNS = [
  /<(script|img|video|audio|source|iframe)\b[^>]*\bsrc\s*=\s*["']https?:\/\//i,
  /<link\b[^>]*\bhref\s*=\s*["']https?:\/\//i,
  /@import\s+(url\()?\s*["']?https?:\/\//i,
  /url\(\s*["']?https?:\/\//i,
];

function stripInvisible(html) {
  return html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '');
}

function visibleText(html) {
  return stripInvisible(html).replace(/<[^>]+>/g, '').replace(/\s+/g, '');
}

function parseHexColor(value) {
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

function contrastRatio(colorA, colorB) {
  const [light, dark] = [relativeLuminance(colorA), relativeLuminance(colorB)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

function readTokens(html, directionId) {
  const block = new RegExp(`\\[data-direction=["']${directionId}["']\\]\\s*\\{([^}]*)\\}`).exec(html);
  const tokens = {};
  if (!block) return tokens;
  for (const match of block[1].matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/gi)) tokens[match[1]] = match[2].trim();
  return tokens;
}

function auditDirection(html, id, body) {
  const results = [];
  const primaryAt = body.search(/data-screen=["']primary["']/);
  const secondaryAt = body.search(/data-screen=["']secondary["']/);
  results.push([primaryAt >= 0, `方向 ${id}：有最常用的那一屏（data-screen="primary"）`]);
  results.push([secondaryAt >= 0, `方向 ${id}：有第二屏（data-screen="secondary"）`]);
  if (primaryAt >= 0) {
    const end = secondaryAt > primaryAt ? secondaryAt : body.length;
    const length = visibleText(body.slice(primaryAt, end)).length;
    results.push([length >= MIN_PRIMARY_TEXT_CHARS, `方向 ${id}：最常用那一屏有 ${length} 个字的内容（至少 ${MIN_PRIMARY_TEXT_CHARS}）`]);
  }
  const tokens = readTokens(html, id);
  const background = tokens.bg && parseHexColor(tokens.bg);
  const ink = tokens.ink && parseHexColor(tokens.ink);
  if (!background || !ink) {
    results.push([false, `方向 ${id}：样式里要有 [data-direction="${id}"] { --bg: #……; --ink: #……; }（用十六进制色值）`]);
    return results;
  }
  const textContrast = contrastRatio(background, ink);
  results.push([textContrast >= MIN_TEXT_CONTRAST, `方向 ${id}：正文对比度 ${textContrast.toFixed(1)}（至少 ${MIN_TEXT_CONTRAST}）`]);
  const muted = tokens.muted && parseHexColor(tokens.muted);
  if (muted) {
    const mutedContrast = contrastRatio(background, muted);
    results.push([mutedContrast >= MIN_MUTED_CONTRAST, `方向 ${id}：次要文字对比度 ${mutedContrast.toFixed(1)}（至少 ${MIN_MUTED_CONTRAST}）`]);
  }
  return results;
}

function auditDocument(html) {
  const results = [];
  results.push([!/name=["']design-scout-template["']/.test(html), '已经换成本产品的内容（删掉 design-scout-template 这个标记）']);
  results.push([/<meta[^>]+name=["']viewport["']/i.test(html), '有 viewport 设置，手机上能看']);
  const external = EXTERNAL_RESOURCE_PATTERNS.find((pattern) => pattern.test(html));
  results.push([!external, external ? `不引用外部资源（命中 ${external}）` : '不引用外部资源']);
  results.push([/data-brief/.test(html), '有定题页（data-brief）']);

  const directions = [...html.matchAll(/<section\b[^>]*data-direction=["']([^"']+)["'][^>]*>([\s\S]*?)<\/section>/g)];
  const countOk = directions.length >= MIN_DIRECTIONS && directions.length <= MAX_DIRECTIONS;
  results.push([countOk, `方向数量 ${directions.length}（要 ${MIN_DIRECTIONS} 到 ${MAX_DIRECTIONS} 个）`]);
  for (const [, id, body] of directions) results.push(...auditDirection(html, id, body));

  const placeholder = PLACEHOLDER_PATTERN.exec(stripInvisible(html).replace(/<[^>]+>/g, ' '));
  results.push([!placeholder, placeholder ? `没有占位文字（发现「${placeholder[0]}」）` : '没有占位文字']);

  const sources = /<section\b[^>]*data-sources[^>]*>([\s\S]*?)<\/section>/.exec(html);
  const linkCount = sources ? (sources[1].match(/<a\b[^>]*href=["']https?:\/\//g) ?? []).length : 0;
  results.push([linkCount >= MIN_SOURCE_LINKS, `来源页列了 ${linkCount} 个参考网址（至少 ${MIN_SOURCE_LINKS}）`]);
  results.push([!(sources && /href=["']https?:\/\/(www\.)?example\.(com|org)/.test(sources[1])), '来源页的网址是真实看过的参考，不是 example.com']);

  const hasMotion = /@keyframes|transition\s*:|animation\s*:/.test(html);
  if (hasMotion) results.push([/prefers-reduced-motion/.test(html), '有动效，并照顾了「减少动态效果」的系统设置']);
  return results;
}

function main() {
  const file = process.argv[2];
  if (!file) {
    console.error('用法：audit.mjs <directions.html>');
    process.exit(2);
  }
  const results = auditDocument(readFileSync(file, 'utf8'));
  for (const [pass, message] of results) console.log(`${pass ? '✓' : '✗'} ${message}`);
  const failed = results.filter(([pass]) => !pass).length;
  console.log(failed ? `\n${failed} 项没过。好不好看、方向之间是否拉开，这个脚本查不了，要截图给人看。` : '\n能用程序查的都过了。好不好看、方向之间是否拉开，要截图给人看。');
  process.exit(failed ? 1 : 0);
}

try {
  main();
} catch (error) {
  console.error(`audit.mjs 出错：${error.message}`);
  process.exit(2);
}

#!/usr/bin/env node
// 差异自查：对比参考站和我们的成品（两份 extract.mjs 的 report.json），看是不是太像。
// 用法：node diffcheck.mjs <参考站 report.json> <我们的 report.json>
import { readFileSync } from 'node:fs';

const TOP_COLORS = 5;
const SAME_COLOR_DISTANCE = 18;
const MAX_SHARED_COLOR_RATIO = 0.6;
const SHINGLE_CHARS = 12;
const MAX_SHARED_SHINGLES = 3;

function rgb(value) {
  const match = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(value);
  return match ? match.slice(1, 4).map(Number) : null;
}

function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function topColors(widthReport) {
  return [...widthReport.background_colors, ...widthReport.text_colors]
    .sort((a, b) => b.weight - a.weight).map((c) => rgb(c.value)).filter(Boolean).slice(0, TOP_COLORS);
}

function shingles(text) {
  const clean = text.replace(/\s+/g, '');
  const set = new Set();
  for (let i = 0; i + SHINGLE_CHARS <= clean.length; i += 1) set.add(clean.slice(i, i + SHINGLE_CHARS));
  return set;
}

function main() {
  const [refPath, oursPath] = process.argv.slice(2);
  if (!refPath || !oursPath) {
    console.error('用法：diffcheck.mjs <参考站 report.json> <我们的 report.json>');
    process.exit(2);
  }
  const ref = JSON.parse(readFileSync(refPath, 'utf8')).widths[0];
  const ours = JSON.parse(readFileSync(oursPath, 'utf8')).widths[0];
  const results = [];

  const refColors = topColors(ref);
  const ourColors = topColors(ours);
  const shared = ourColors.filter((c) => refColors.some((r) => distance(c, r) < SAME_COLOR_DISTANCE)).length;
  const ratio = ourColors.length ? shared / ourColors.length : 0;
  results.push([ratio <= MAX_SHARED_COLOR_RATIO, `主要颜色重合 ${shared}/${ourColors.length}（不超过 ${Math.round(MAX_SHARED_COLOR_RATIO * 100)}%）`]);

  const refFonts = new Set(ref.font_families.slice(0, 3).map((f) => f.value.toLowerCase()));
  const sameFonts = ours.font_families.slice(0, 3).map((f) => f.value).filter((f) => refFonts.has(f.toLowerCase()));
  results.push([sameFonts.length === 0, sameFonts.length ? `主要字体与参考站相同：${sameFonts.join('、')}` : '主要字体与参考站不同']);

  const refText = shingles(ref.text_sample ?? '');
  const copied = [...shingles(ours.text_sample ?? '')].filter((s) => refText.has(s));
  results.push([copied.length <= MAX_SHARED_SHINGLES, `与参考站连续 ${SHINGLE_CHARS} 字相同的片段 ${copied.length} 处${copied.length ? `，例：「${copied[0]}」` : ''}`]);

  const sameLibs = ours.libraries.filter((l) => ref.libraries.includes(l));
  console.log(`参考：${ref.title}\n我们：${ours.title}\n`);
  for (const [pass, message] of results) console.log(`${pass ? '✓' : '✗'} ${message}`);
  if (sameLibs.length) console.log(`· 用了同样的库：${sameLibs.join('、')}（用同样的库没问题，只是提醒：效果的写法要自己写）`);
  const failed = results.filter(([pass]) => !pass).length;
  console.log(failed ? `\n${failed} 项太像，回到 deconstruct.md 第 5 步换隐喻、配色或字体。` : '\n程序能查的都过了。仍要并排截图给人看：会不会被认成那个站。');
  process.exit(failed ? 1 : 0);
}

try {
  main();
} catch (error) {
  console.error(`diffcheck.mjs 出错：${error.message}`);
  process.exit(2);
}

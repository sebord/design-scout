#!/usr/bin/env node
// 量一个网页的设计参数：颜色及面积占比、字体和字号、行高、间距、圆角、阴影、动效、用到的库。
// 只做分析：不下载对方的图片、字体和代码。截图只存在 --out 目录里供本机查看。
// 需要 Playwright：先找 PLAYWRIGHT_MODULE，再找本机的 playwright 包。
// 用法：node extract.mjs <网址或 file:// 路径> --out <目录> [--wait 毫秒]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const WIDTHS = [1440, 768, 390];
const TOP_N = 12;

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  for (const candidate of [process.env.PLAYWRIGHT_MODULE, 'playwright', 'playwright-core'].filter(Boolean)) {
    try {
      return require(candidate);
    } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND') throw error;
    }
  }
  throw new Error('找不到 Playwright。先 npm i -D playwright，或设置 PLAYWRIGHT_MODULE 指向已有的安装目录。');
}

function parseArgs(argv) {
  const options = { url: argv[0], out: null, wait: 2500 };
  for (let i = 1; i < argv.length; i += 1) {
    if (argv[i] === '--out') options.out = argv[(i += 1)];
    else if (argv[i] === '--wait') options.wait = Number(argv[(i += 1)]);
    else throw new Error(`不认识的参数：${argv[i]}`);
  }
  if (!options.url || !options.out) throw new Error('用法：extract.mjs <网址> --out <目录> [--wait 毫秒]');
  return options;
}

/* 在页面里运行：统计看得见的元素的样式，按面积或字数加权。 */
function measurePage(topN) {
  const tally = () => new Map();
  const add = (map, key, weight) => { if (key) map.set(key, (map.get(key) ?? 0) + weight); };
  const top = (map, n) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([value, weight]) => ({ value, weight: Math.round(weight) }));
  const bg = tally(), text = tally(), fonts = tally(), sizes = tally(), weights = tally(), lineHeights = tally(), radii = tally(), shadows = tally(), gaps = tally(), motion = tally();
  const viewArea = innerWidth * Math.max(innerHeight, document.documentElement.scrollHeight);
  for (const el of document.querySelectorAll('body *')) {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
    const rect = el.getBoundingClientRect();
    const area = rect.width * rect.height;
    if (area < 4) continue;
    if (style.backgroundColor !== 'rgba(0, 0, 0, 0)' && style.backgroundColor !== 'transparent') add(bg, style.backgroundColor, area / viewArea * 1000);
    if (style.borderRadius !== '0px') add(radii, style.borderRadius, 1);
    if (style.boxShadow !== 'none') add(shadows, style.boxShadow, 1);
    for (const key of ['gap', 'paddingTop', 'paddingLeft', 'marginBottom']) if (style[key] && style[key] !== '0px' && style[key] !== 'normal') add(gaps, style[key], 1);
    if (style.transitionDuration !== '0s') add(motion, `transition ${style.transitionDuration} ${style.transitionTimingFunction}`, 1);
    if (style.animationName !== 'none') add(motion, `animation ${style.animationDuration} ${style.animationTimingFunction}`, 1);
    const ownText = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('');
    if (ownText) {
      add(text, style.color, ownText.length);
      add(fonts, style.fontFamily.split(',')[0].replace(/["']/g, '').trim(), ownText.length);
      add(sizes, style.fontSize, ownText.length);
      add(weights, style.fontWeight, ownText.length);
      add(lineHeights, style.lineHeight, ownText.length);
    }
  }
  for (const animation of document.getAnimations()) {
    const timing = animation.effect?.getTiming?.();
    if (timing) add(motion, `waapi ${timing.duration}ms ${timing.easing}`, 1);
  }
  const rootVars = {};
  for (const sheet of document.styleSheets) {
    let rules;
    try { rules = sheet.cssRules; } catch { continue; }
    for (const rule of rules) {
      if (rule.selectorText === ':root') for (const name of rule.style) if (name.startsWith('--')) rootVars[name] = rule.style.getPropertyValue(name).trim();
    }
  }
  const libs = { three: 'THREE' in window, gsap: 'gsap' in window, lenis: 'Lenis' in window || 'lenis' in window, lottie: 'lottie' in window || 'bodymovin' in window,
    barba: 'barba' in window, webflow: 'Webflow' in window, jquery: 'jQuery' in window, swiper: 'Swiper' in window };
  const scripts = [...document.scripts].map((s) => s.src).filter(Boolean).map((src) => new URL(src).pathname.split('/').pop()).slice(0, 30);
  return {
    title: document.title,
    viewport: [innerWidth, innerHeight], page_height: document.documentElement.scrollHeight,
    canvases: document.querySelectorAll('canvas').length,
    background_colors: top(bg, topN), text_colors: top(text, topN), font_families: top(fonts, topN), font_sizes: top(sizes, topN),
    font_weights: top(weights, topN), line_heights: top(lineHeights, topN), radii: top(radii, topN), shadows: top(shadows, 6), spacing: top(gaps, topN),
    motion: top(motion, topN), root_css_variables: rootVars, libraries: Object.keys(libs).filter((k) => libs[k]), script_files: scripts,
    text_sample: document.body.innerText.replace(/\s+/g, ' ').slice(0, 4000),
  };
}

function toMarkdown(report) {
  const list = (items) => items.map((i) => `${i.value}（${i.weight}）`).join('；') || '无';
  const desk = report.widths[0];
  return [
    `# 设计参数报告：${report.url}`,
    `采集时间 ${report.captured_at}。只做分析用，截图和文字样本不进交付。`,
    `- 页面标题：${desk.title}`,
    `- 画布元素：${desk.canvases} 个；检测到的库：${desk.libraries.join('、') || '无'}`,
    `- 背景色（按面积）：${list(desk.background_colors)}`,
    `- 文字色（按字数）：${list(desk.text_colors)}`,
    `- 字体（按字数）：${list(desk.font_families)}`,
    `- 字号（按字数）：${list(desk.font_sizes)}`,
    `- 字重：${list(desk.font_weights)}；行高：${list(desk.line_heights)}`,
    `- 圆角：${list(desk.radii)}`,
    `- 间距：${list(desk.spacing)}`,
    `- 动效：${list(desk.motion)}`,
    `- 阴影：${list(desk.shadows)}`,
    `- 各宽度页面高度：${report.widths.map((w) => `${w.viewport[0]} 宽 → ${w.page_height}`).join('；')}`,
    '',
    '下一步：按 references/deconstruct.md 写手法卡，不要照这些数值原样套用。',
  ].join('\n');
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const { chromium } = loadPlaywright();
  const outDir = resolve(options.out);
  mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const report = { url: options.url, captured_at: new Date().toISOString(), widths: [] };
  try {
    for (const width of WIDTHS) {
      const page = await browser.newPage({ viewport: { width, height: Math.round(width * 0.62) } });
      await page.goto(options.url, { waitUntil: 'load', timeout: 60000 });
      await page.waitForTimeout(options.wait);
      const blocked = await page.evaluate(() => /just a moment|attention required|access denied|verify you are human|请稍候|安全验证/i.test(`${document.title} ${document.body?.innerText.slice(0, 300) ?? ''}`));
      if (blocked) throw new Error('对方的防机器人页面拦住了，量到的不是网站本身。不要设法绕过：换一个参考，或者在自己的浏览器里打开后截图再分析。');
      await page.screenshot({ path: join(outDir, `shot-${width}.png`) });
      report.widths.push(await page.evaluate(measurePage, TOP_N));
      await page.close();
    }
  } finally {
    await browser.close();
  }
  writeFileSync(join(outDir, 'report.json'), JSON.stringify(report, null, 2));
  writeFileSync(join(outDir, 'report.md'), toMarkdown(report));
  console.log(toMarkdown(report));
}

main().catch((error) => {
  console.error(`extract.mjs 出错：${error.message}`);
  process.exit(1);
});

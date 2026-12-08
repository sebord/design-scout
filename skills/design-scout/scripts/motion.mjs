#!/usr/bin/env node
// 把一个动效或滚动叙事逐帧录下来：打开页面，可选点击某元素或按滚动进度步进，每隔固定时间截一张图，
// 最后把所有帧按时间排成一张帧序列图（sheet.png），方便不能看视频的人和模型检查节奏和落点。
// 需要 Playwright：先找 PLAYWRIGHT_MODULE，再找本机的 playwright 包。
// 用法：node motion.mjs <网址或文件路径> --out <目录> [--click 选择器] [--scroll auto|像素] [--clip 选择器]
//        [--pre 选择器（录之前先点，可重复）] [--frames 12] [--every 100] [--width 1440] [--height 900] [--wait 800]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const NUMBER_OPTIONS = new Set(['frames', 'every', 'width', 'height', 'wait']);
const SHEET_COLUMNS = 4;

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
  const options = { target: argv[0], out: null, click: null, scroll: null, clip: null, pre: [], frames: 12, every: 100, width: 1440, height: 900, wait: 800 };
  for (let i = 1; i < argv.length; i += 1) {
    const key = argv[i].replace(/^--/, '');
    if (!(key in options) || key === 'target') throw new Error(`不认识的参数：${argv[i]}`);
    const value = argv[(i += 1)];
    if (key === 'pre') options.pre.push(value);
    else options[key] = NUMBER_OPTIONS.has(key) ? Number(value) : value;
  }
  if (!options.target || !options.out) {
    throw new Error('用法：motion.mjs <网址或文件路径> --out <目录> [--click 选择器 | --scroll auto|像素] [--clip 选择器] [--frames 12] [--every 100]');
  }
  return options;
}

function toUrl(target) {
  return /^(https?|file):\/\//.test(target) ? target : pathToFileURL(resolve(target)).href;
}

async function preparePreClicks(page, pre) {
  for (const selector of pre) {
    await page.locator(selector).first().click();
    await page.waitForTimeout(300);
  }
}

export async function captureFrames(page, options, outDir) {
  await preparePreClicks(page, options.pre);
  const clipTarget = options.clip ? page.locator(options.clip).first() : null;
  if (options.click) await page.locator(options.click).first().click();
  const started = Date.now();
  const frames = [];
  for (let index = 0; index < options.frames; index += 1) {
    const due = started + index * options.every;
    const delay = due - Date.now();
    if (delay > 0) await page.waitForTimeout(delay);
    const file = `frame-${String(index).padStart(2, '0')}.png`;
    const shot = { path: join(outDir, file), animations: 'allow' };
    if (clipTarget) await clipTarget.screenshot(shot);
    else await page.screenshot(shot);
    const ms = Date.now() - started;
    frames.push({ file, ms, caption: `${ms} ms` });
  }
  return frames;
}

export async function captureScrollFrames(page, options, outDir) {
  await preparePreClicks(page, options.pre);
  const clipTarget = options.clip ? page.locator(options.clip).first() : null;
  const maxScroll = await page.evaluate(() => Math.max(0, document.documentElement.scrollHeight - window.innerHeight));
  if (maxScroll === 0) {
    console.log('提示：当前页面高度不超过视口，可滚动距离为 0px，将按原地时间间隔采样。');
  }
  const targetDistance = options.scroll === 'auto' ? maxScroll : Math.min(maxScroll, Math.max(0, Number(options.scroll) || 0));
  const started = Date.now();
  const frames = [];
  const steps = Math.max(1, options.frames - 1);
  for (let index = 0; index < options.frames; index += 1) {
    const progress = options.frames === 1 ? 0 : index / steps;
    const y = Math.round(targetDistance * progress);
    await page.evaluate((scrollY) => window.scrollTo({ top: scrollY, behavior: 'instant' }), y);
    await page.waitForTimeout(options.every);
    const file = `frame-${String(index).padStart(2, '0')}.png`;
    const shot = { path: join(outDir, file), animations: 'allow' };
    if (clipTarget) await clipTarget.screenshot(shot);
    else await page.screenshot(shot);
    const pct = targetDistance > 0 ? Math.round((y / targetDistance) * 100) : 0;
    const ms = Date.now() - started;
    frames.push({ file, ms, scrollY: y, caption: `${pct}% · ${y}px (${ms} ms)` });
  }
  return frames;
}

function sheetHtml(frames, options) {
  const cells = frames
    .map(({ file, caption, ms }) => `<figure><img src="${file}"><figcaption>${caption ?? `${ms} ms`}</figcaption></figure>`)
    .join('');
  const modeLabel = options.scroll !== null
    ? ` · 滚动 ${options.scroll} (${options.frames} 帧)`
    : options.click
      ? ` · 点击 ${options.click} · 每 ${options.every} ms 一帧`
      : ` · 每 ${options.every} ms 一帧`;
  const title = `${options.target}${modeLabel}`;
  return `<!doctype html><meta charset="utf-8"><style>
body{margin:0;padding:16px;background:#f5f4f0;font:13px -apple-system,"PingFang SC",sans-serif;color:#14161b}
h1{font-size:14px;margin:0 0 12px;word-break:break-all}
main{display:grid;grid-template-columns:repeat(${SHEET_COLUMNS},1fr);gap:10px}
figure{margin:0;background:#fff;border:1px solid #d9d6cf;padding:4px}
img{width:100%;display:block}figcaption{font:11px Menlo,monospace;color:#5b6470;padding:4px 2px 0}
</style><h1>${title}</h1><main>${cells}</main>`;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const outDir = resolve(options.out);
  mkdirSync(outDir, { recursive: true });
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: options.width, height: options.height } });
    await page.goto(toUrl(options.target), { waitUntil: 'load' });
    await page.waitForTimeout(options.wait);
    const frames = options.scroll !== null
      ? await captureScrollFrames(page, options, outDir)
      : await captureFrames(page, options, outDir);
    writeFileSync(join(outDir, 'sheet.html'), sheetHtml(frames, options));
    const sheet = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    await sheet.goto(pathToFileURL(join(outDir, 'sheet.html')).href, { waitUntil: 'load' });
    await sheet.screenshot({ path: join(outDir, 'sheet.png'), fullPage: true });
    console.log(`录了 ${frames.length} 帧，帧序列图：${join(outDir, 'sheet.png')}`);
  } finally {
    await browser.close();
  }
}

const isCli = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);
if (isCli) {
  main().catch((error) => {
    console.error(`motion.mjs 出错：${error.message}`);
    process.exit(2);
  });
}

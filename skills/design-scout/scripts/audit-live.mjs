#!/usr/bin/env node
// 旗舰单页模式真实工程验收脚本：对运行中的 http://localhost:... 或本地 HTML 检查报错、破图、双宽溢出、
// 真实视觉资产、占位文案、减少动效支持，并在提供 --ref 时生成左标杆右我方的并排对照图 compare.png。
// 需要 Playwright：先找 PLAYWRIGHT_MODULE，再找本机的 playwright 包。
// 用法：node audit-live.mjs <网址或本地html> --out <目录> [--ref <标杆图.png>] [--wait 2000] [--min-assets 1]
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { hasPlaceholderText } from './audit-lib.mjs';

const NUMBER_OPTIONS = new Set(['wait', 'min-assets']);
const IGNORE_HTTP_ERROR_URL = /\/favicon\.ico(\?|$)/i;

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
  const options = { target: argv[0], out: null, ref: null, wait: 2000, minAssets: 1 };
  for (let i = 1; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) throw new Error(`不认识的参数：${arg}`);
    const key = arg.slice(2);
    if (!['out', 'ref', 'wait', 'min-assets'].includes(key)) throw new Error(`不认识的参数：${arg}`);
    const value = argv[(i += 1)];
    if (value === undefined) throw new Error(`参数 ${arg} 缺少值`);
    if (key === 'min-assets') options.minAssets = Number(value);
    else if (NUMBER_OPTIONS.has(key)) options[key] = Number(value);
    else options[key] = value;
  }
  if (!options.target || !options.out) {
    throw new Error('用法：audit-live.mjs <网址或本地html> --out <目录> [--ref <标杆图.png>] [--wait 2000] [--min-assets 1]');
  }
  return options;
}

function toUrl(target) {
  return /^(https?|file):\/\//.test(target) ? target : pathToFileURL(resolve(target)).href;
}

async function inspectViewport(page, targetUrl, width, height, waitMs, shotPath) {
  const pageErrors = [];
  const consoleErrors = [];
  const failedRequests = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && !IGNORE_HTTP_ERROR_URL.test(res.url())) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });
  page.on('requestfailed', (req) => {
    if (!IGNORE_HTTP_ERROR_URL.test(req.url())) {
      failedRequests.push(`FAILED ${req.url()} (${req.failure()?.errorText || 'error'})`);
    }
  });

  await page.setViewportSize({ width, height });
  await page.goto(targetUrl, { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(waitMs);
  await page.screenshot({ path: shotPath });

  const dom = await page.evaluate(() => {
    const overflow = document.documentElement.scrollWidth > window.innerWidth + 2;
    const imgs = [...document.querySelectorAll('img')];
    const brokenImages = imgs
      .filter((img) => !img.complete || img.naturalWidth === 0)
      .map((img) => img.getAttribute('src') || img.alt || '(未命名图片)');
    const largeImages = imgs.filter((img) => {
      if (!img.complete || img.naturalWidth === 0) return false;
      const r = img.getBoundingClientRect();
      return r.width >= 200 || r.height >= 200;
    }).length;
    const videos = [...document.querySelectorAll('video')].filter((v) => {
      const r = v.getBoundingClientRect();
      return r.width >= 100 && r.height >= 100;
    }).length;
    const canvases = [...document.querySelectorAll('canvas')].filter((c) => {
      const r = c.getBoundingClientRect();
      return r.width * r.height >= 10000;
    }).length;
    const largeSvgs = [...document.querySelectorAll('svg')].filter((s) => {
      const r = s.getBoundingClientRect();
      return r.width * r.height >= 10000;
    }).length;
    const loadedFonts = [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, '').trim()))];

    let hasMotionRules = false;
    let hasReducedMotion = false;
    for (const sheet of document.styleSheets) {
      let rules;
      try { rules = sheet.cssRules; } catch { continue; }
      for (const rule of rules) {
        const cssText = rule.cssText || '';
        if (/@keyframes|animation:|transition:/i.test(cssText)) hasMotionRules = true;
        if (/prefers-reduced-motion/i.test(cssText)) hasReducedMotion = true;
      }
    }
    const bodyText = document.body?.innerText || '';
    return {
      title: document.title,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      overflow,
      brokenImages,
      assetCount: largeImages + videos + canvases + largeSvgs,
      assetBreakdown: { largeImages, videos, canvases, largeSvgs },
      loadedFonts,
      hasMotionRules: hasMotionRules || canvases > 0 || videos > 0,
      hasReducedMotion,
      bodyText,
    };
  });

  return { pageErrors, consoleErrors, failedRequests, dom };
}

export async function renderCompareSheet(browser, refPath, liveShotPath, outDir) {
  const absRef = resolve(refPath);
  if (!existsSync(absRef)) throw new Error(`找不到标杆参考图：${absRef}`);
  const refCopy = join(outDir, 'ref-benchmark.png');
  copyFileSync(absRef, refCopy);
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
body{margin:0;padding:20px;background:#f5f4f0;color:#14161b;font:13px -apple-system,"PingFang SC",sans-serif}
h1{margin:0 0 14px;font-size:15px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}
figure{margin:0;background:#fff;border:1px solid #d9d6cf;border-radius:8px;overflow:hidden}
figcaption{padding:8px 12px;font:600 12px/1.2 ui-monospace,Menlo,monospace;border-bottom:1px solid #e6e3dc;background:#faf9f6}
img{width:100%;display:block}
</style></head><body>
<h1>标杆对照实拍（左：选中标杆参考 · 右：当前实现 1440px）</h1>
<div class="grid">
  <figure><figcaption>BENCHMARK · 标杆参考</figcaption><img src="ref-benchmark.png"></figure>
  <figure><figcaption>CURRENT · 当前工程实拍 (1440x900)</figcaption><img src="live-1440.png"></figure>
</div>
</body></html>`;
  writeFileSync(join(outDir, 'compare.html'), html);
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.goto(pathToFileURL(join(outDir, 'compare.html')).href, { waitUntil: 'load' });
  await page.screenshot({ path: join(outDir, 'compare.png'), fullPage: true });
  await page.close();
  return join(outDir, 'compare.png');
}

export async function runLiveAudit(options) {
  const outDir = resolve(options.out);
  mkdirSync(outDir, { recursive: true });
  const targetUrl = toUrl(options.target);
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  const results = [];
  let comparePath = null;
  try {
    const deskPage = await browser.newPage();
    const desk = await inspectViewport(deskPage, targetUrl, 1440, 900, options.wait, join(outDir, 'live-1440.png'));
    await deskPage.close();

    const mobPage = await browser.newPage();
    const mob = await inspectViewport(mobPage, targetUrl, 390, 844, options.wait, join(outDir, 'live-390.png'));
    await mobPage.close();

    const totalErrors = desk.pageErrors.length + desk.consoleErrors.length + mob.pageErrors.length + mob.consoleErrors.length;
    const errorSample = [...desk.pageErrors, ...desk.consoleErrors, ...mob.pageErrors, ...mob.consoleErrors][0] ?? '';
    results.push([totalErrors === 0, totalErrors === 0 ? '控制台与运行时零报错' : `发现 ${totalErrors} 条运行时/控制台报错（例：${errorSample.slice(0, 100)}）`]);

    const totalHttpFail = desk.failedRequests.length + mob.failedRequests.length;
    const failSample = [...desk.failedRequests, ...mob.failedRequests][0] ?? '';
    results.push([totalHttpFail === 0, totalHttpFail === 0 ? '所有静态资源与接口加载正常（无 4xx/5xx）' : `有 ${totalHttpFail} 个资源加载失败（例：${failSample.slice(0, 100)}）`]);

    results.push([!desk.dom.overflow, desk.dom.overflow ? `1440 桌面端横向溢出（scrollWidth ${desk.dom.scrollWidth} > ${desk.dom.innerWidth}）` : '1440 桌面端无横向溢出']);
    results.push([!mob.dom.overflow, mob.dom.overflow ? `390 手机端横向溢出（scrollWidth ${mob.dom.scrollWidth} > ${mob.dom.innerWidth}）` : '390 手机端无横向溢出']);

    const broken = [...new Set([...desk.dom.brokenImages, ...mob.dom.brokenImages])];
    results.push([broken.length === 0, broken.length === 0 ? '页面无破图' : `发现 ${broken.length} 张破图（${broken.slice(0, 3).join('、')}）`]);

    const b = desk.dom.assetBreakdown;
    results.push([desk.dom.assetCount >= options.minAssets, `真实视觉资产 ${desk.dom.assetCount} 处（大图 ${b.largeImages} / 视频 ${b.videos} / 有效 Canvas ${b.canvases} / 大型 SVG ${b.largeSvgs}，至少 ${options.minAssets}）`]);

    const placeholder = hasPlaceholderText(desk.dom.bodyText);
    results.push([!placeholder, placeholder ? `发现占位文字（「${placeholder[0]}」）` : '无占位文字，已使用真实业务文案']);

    if (desk.dom.hasMotionRules) {
      results.push([desk.dom.hasReducedMotion, desk.dom.hasReducedMotion ? '已适配 prefers-reduced-motion 减动效规则' : '存在动效或实时渲染，但未检测到 prefers-reduced-motion 适配']);
    }

    if (options.ref) {
      comparePath = await renderCompareSheet(browser, options.ref, join(outDir, 'live-1440.png'), outDir);
    }

    const report = {
      audited_at: new Date().toISOString(),
      target: targetUrl,
      loaded_fonts: desk.dom.loadedFonts,
      desktop: { width: 1440, overflow: desk.dom.overflow, assets: desk.dom.assetBreakdown, screenshot: 'live-1440.png' },
      mobile: { width: 390, overflow: mob.dom.overflow, screenshot: 'live-390.png' },
      compare_screenshot: comparePath ? 'compare.png' : null,
      checks: results.map(([pass, message]) => ({ pass, message })),
    };
    writeFileSync(join(outDir, 'live-report.json'), JSON.stringify(report, null, 2));
  } finally {
    await browser.close();
  }
  return { results, outDir, comparePath };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const { results, outDir, comparePath } = await runLiveAudit(options);
  for (const [pass, message] of results) console.log(`${pass ? '✓' : '✗'} ${message}`);
  const failed = results.filter(([pass]) => !pass).length;
  console.log(`\n实拍产物：${join(outDir, 'live-1440.png')}、${join(outDir, 'live-390.png')}${comparePath ? `、${comparePath}` : ''}`);
  console.log(failed ? `${failed} 项未通过，请修复后重测。` : '全部运行检查已通过；请亲自查看实拍截图并与标杆对照打磨。');
  process.exit(failed ? 1 : 0);
}

const isCli = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);
if (isCli) {
  main().catch((error) => {
    console.error(`audit-live.mjs 出错：${error.message}`);
    process.exit(2);
  });
}

#!/usr/bin/env node
// 批量打开顶尖参考站，实拍首屏并探测创意开发技术栈，生成标杆图墙（board.png / board.html / board.json）。
// 只做分析：不下载对方素材；遇防机器人页面会停下并如实标成 blocked，不设法绕过；单站失败不拖垮整批。
// 需要 Playwright：先找 PLAYWRIGHT_MODULE，再找本机的 playwright 包。
// 用法：node scout-board.mjs --out <目录> <网址1> <网址2> ... [--list 文件] [--width 1440] [--height 900] [--wait 3000] [--timeout 25000]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const BLOCK_PATTERN = /just a moment|attention required|access denied|verify you are human|checking your browser|enable javascript and cookies|请稍候|安全验证|人机验证/i;
const NUMBER_OPTIONS = new Set(['width', 'height', 'wait', 'timeout']);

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
  const options = { out: null, list: null, urls: [], width: 1440, height: 900, wait: 3000, timeout: 25000 };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      if (!(key in options) || key === 'urls') throw new Error(`不认识的参数：${arg}`);
      const value = argv[(i += 1)];
      if (value === undefined) throw new Error(`参数 ${arg} 缺少值`);
      options[key] = NUMBER_OPTIONS.has(key) ? Number(value) : value;
    } else {
      options.urls.push(arg);
    }
  }
  if (options.list) {
    const lines = readFileSync(options.list, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
    options.urls.push(...lines);
  }
  options.urls = [...new Set(options.urls.map((u) => (/^https?:\/\//i.test(u) ? u : `https://${u}`)))];
  if (!options.out || options.urls.length === 0) {
    throw new Error('用法：scout-board.mjs --out <目录> <网址1> <网址2> ... [--list 文件] [--width 1440] [--height 900] [--wait 3000] [--timeout 25000]');
  }
  return options;
}

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function probePageMeta(page) {
  return page.evaluate(() => {
    const bodyText = document.body?.innerText?.slice(0, 400) ?? '';
    const title = document.title ?? '';
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    const viewArea = vw * vh;
    let maxCanvasRatio = 0;
    const canvases = [...document.querySelectorAll('canvas')];
    for (const c of canvases) {
      const r = c.getBoundingClientRect();
      const ratio = (r.width * r.height) / viewArea;
      if (ratio > maxCanvasRatio) maxCanvasRatio = ratio;
    }
    const scriptUrls = [...document.scripts].map((s) => s.src || '').filter(Boolean).join(' ').toLowerCase();
    const resUrls = performance.getEntriesByType('resource').map((e) => e.name || '').join(' ').toLowerCase();
    const bundle = `${scriptUrls} ${resUrls}`;
    const detected = {
      WebGL: canvases.length > 0 && ('WebGLRenderingContext' in window || 'THREE' in window),
      Three: 'THREE' in window || /\bthree(\.min|\.module)?\.js/.test(bundle),
      R3F: '@react-three' in window || /react-three-fiber|@react-three/.test(bundle),
      GSAP: 'gsap' in window || /\bgsap(\.min)?\.js/.test(bundle),
      Lenis: 'Lenis' in window || 'lenis' in window || /\blenis(\.min)?\.js/.test(bundle),
      Pixi: 'PIXI' in window || /\bpixi(\.min)?\.js/.test(bundle),
      Spline: /spline-viewer|@splinetool/.test(bundle) || Boolean(document.querySelector('spline-viewer')),
      Lottie: 'lottie' in window || 'bodymovin' in window || /\blottie/.test(bundle),
      FramerMotion: /framer-motion/.test(bundle),
    };
    const techTags = Object.keys(detected).filter((k) => detected[k]);
    const bodyStyle = document.body ? getComputedStyle(document.body) : null;
    const htmlStyle = getComputedStyle(document.documentElement);
    const bgColor = bodyStyle && bodyStyle.backgroundColor !== 'rgba(0, 0, 0, 0)'
      ? bodyStyle.backgroundColor
      : htmlStyle.backgroundColor;
    const textColor = bodyStyle?.color ?? htmlStyle.color;
    return {
      title,
      body_sample: bodyText,
      canvases: canvases.length,
      max_canvas_ratio: Number(maxCanvasRatio.toFixed(2)),
      tech_tags: techTags,
      palette: { bg: bgColor, ink: textColor },
      page_height: document.documentElement.scrollHeight,
    };
  });
}

export function buildBoardHtml(items) {
  const cards = items.map((item) => {
    const num = String(item.index).padStart(2, '0');
    let host = item.url;
    try { host = new URL(item.final_url || item.url).hostname.replace(/^www\./, ''); } catch {}
    const statusBadge = item.status === 'ok'
      ? '<span class="badge ok">已实拍</span>'
      : item.status === 'blocked'
        ? '<span class="badge blocked">防机器人拦截</span>'
        : '<span class="badge err">加载失败</span>';
    const tags = (item.tech_tags ?? []).slice(0, 5).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('');
    const thumb = item.screenshot
      ? `<img src="${escapeHtml(item.screenshot)}" alt="${escapeHtml(host)}">`
      : `<div class="placeholder">${escapeHtml(item.error || item.status)}</div>`;
    const metaLine = item.status === 'ok'
      ? `Canvas 占比 ${Math.round((item.max_canvas_ratio ?? 0) * 100)}% · 高度 ${item.page_height}px`
      : escapeHtml(item.error || '未能打开画面');
    return `<article class="card status-${escapeHtml(item.status)}">
      <div class="thumb">${thumb}<span class="num">${num}</span>${statusBadge}</div>
      <div class="info">
        <div class="head"><strong>${escapeHtml(host)}</strong><span class="title">${escapeHtml(item.title || '无标题')}</span></div>
        <div class="tags">${tags || '<span class="tag muted">DOM / CSS</span>'}</div>
        <p class="meta">${metaLine}</p>
        <p class="url">${escapeHtml(item.url)}</p>
      </div>
    </article>`;
  }).join('\n');

  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>design-scout 标杆图墙</title>
<style>
*{box-sizing:border-box}
body{margin:0;padding:24px;background:#f5f4f0;color:#14161b;font:13px/1.45 -apple-system,"PingFang SC","Helvetica Neue",sans-serif}
header{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:18px;border-bottom:1px solid #d9d6cf;padding-bottom:10px}
header h1{margin:0;font-size:18px;font-weight:600;letter-spacing:-0.01em}
header span{font-size:12px;color:#5b6470;font-family:ui-monospace,Menlo,monospace}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(440px,1fr));gap:18px}
.card{background:#fff;border:1px solid #d9d6cf;border-radius:10px;overflow:hidden;display:flex;flex-direction:column}
.thumb{position:relative;aspect-ratio:16/10;background:#e6e3dc;overflow:hidden}
.thumb img{width:100%;height:100%;object-fit:cover;object-position:top center;display:block}
.placeholder{width:100%;height:100%;display:flex;align-items:center;justify-content:center;padding:18px;text-align:center;color:#7a3e3e;background:#f5eaea;font-size:12px}
.num{position:absolute;top:10px;left:10px;background:#14161b;color:#fff;font:600 13px/1 ui-monospace,Menlo,monospace;padding:6px 9px;border-radius:6px}
.badge{position:absolute;top:10px;right:10px;font-size:11px;font-weight:600;padding:4px 8px;border-radius:6px}
.badge.ok{background:rgba(20,108,67,.9);color:#fff}
.badge.blocked{background:rgba(168,93,14,.92);color:#fff}
.badge.err{background:rgba(166,43,43,.92);color:#fff}
.info{padding:12px 14px 14px;display:flex;flex-direction:column;gap:6px}
.head{display:flex;justify-content:space-between;gap:10px;align-items:baseline}
.head strong{font-size:14px}
.head .title{font-size:12px;color:#5b6470;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:60%}
.tags{display:flex;flex-wrap:wrap;gap:6px}
.tag{font:11px/1 ui-monospace,Menlo,monospace;background:#efede8;color:#2c313a;padding:4px 7px;border-radius:4px}
.tag.muted{color:#6f7782}
.meta{margin:0;font-size:12px;color:#4a515d}
.url{margin:0;font:11px/1.3 ui-monospace,Menlo,monospace;color:#747c87;word-break:break-all}
</style></head><body>
<header><h1>design-scout 标杆实拍图墙（按编号点选主标杆与局部技法标杆）</h1><span>共 ${items.length} 站 · ${new Date().toISOString().slice(0, 16)}</span></header>
<main>${cards}</main>
</body></html>`;
}

async function captureSite(browser, url, index, options, outDir) {
  const num = String(index).padStart(2, '0');
  const shotName = `shot-${num}.png`;
  const context = await browser.newContext({ viewport: { width: options.width, height: options.height } });
  const page = await context.newPage();
  try {
    try {
      await page.goto(url, { waitUntil: 'load', timeout: options.timeout });
    } catch (error) {
      if (!/timeout/i.test(error.message)) {
        return { index, url, status: 'error', screenshot: null, tech_tags: [], error: `导航失败：${error.message.split('\n')[0]}` };
      }
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: options.timeout });
      } catch (err2) {
        return { index, url, status: 'error', screenshot: null, tech_tags: [], error: `导航失败：${err2.message.split('\n')[0]}` };
      }
    }
    await page.waitForTimeout(options.wait);
    let meta = await probePageMeta(page);
    if (!BLOCK_PATTERN.test(`${meta.title} ${meta.body_sample}`) && meta.body_sample.trim().length < 80 && /(loading|load\s|^\s*[-=+.]+\s*$)/i.test(meta.body_sample.trim())) {
      await page.waitForTimeout(Math.min(4000, options.wait + 1500));
      meta = await probePageMeta(page);
    }
    if (BLOCK_PATTERN.test(`${meta.title} ${meta.body_sample}`)) {
      return {
        index,
        url,
        final_url: page.url(),
        status: 'blocked',
        screenshot: null,
        title: meta.title,
        tech_tags: [],
        error: '遇到防机器人/安全验证页，未绕过。如需参考请在本地浏览器打开后截图。',
      };
    }
    await page.screenshot({ path: join(outDir, shotName) });
    return {
      index,
      url,
      final_url: page.url(),
      status: 'ok',
      screenshot: shotName,
      title: meta.title,
      canvases: meta.canvases,
      max_canvas_ratio: meta.max_canvas_ratio,
      tech_tags: meta.tech_tags,
      palette: meta.palette,
      page_height: meta.page_height,
    };
  } catch (error) {
    return { index, url, status: 'error', screenshot: null, tech_tags: [], error: error.message.split('\n')[0] };
  } finally {
    await context.close();
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const outDir = resolve(options.out);
  mkdirSync(outDir, { recursive: true });
  const { chromium } = loadPlaywright();
  const items = [];
  const captureBrowser = await chromium.launch();
  try {
    for (let i = 0; i < options.urls.length; i += 1) {
      items.push(await captureSite(captureBrowser, options.urls[i], i + 1, options, outDir));
    }
  } finally {
    await captureBrowser.close();
  }
  const html = buildBoardHtml(items);
  writeFileSync(join(outDir, 'board.html'), html);
  const boardBrowser = await chromium.launch();
  try {
    const boardPage = await boardBrowser.newPage({ viewport: { width: 1480, height: 900 } });
    await boardPage.goto(pathToFileURL(join(outDir, 'board.html')).href, { waitUntil: 'load' });
    await boardPage.screenshot({ path: join(outDir, 'board.png'), fullPage: true });
    await boardPage.close();
  } finally {
    await boardBrowser.close();
  }
  const summary = { generated_at: new Date().toISOString(), count: items.length, items };
  writeFileSync(join(outDir, 'board.json'), JSON.stringify(summary, null, 2));
  for (const item of items) {
    const mark = item.status === 'ok' ? '✓' : '!';
    const detail = item.status === 'ok' ? `${item.title || item.url} [${item.tech_tags.join(', ') || 'DOM'}]` : `${item.status}: ${item.error}`;
    console.log(`${mark} [${String(item.index).padStart(2, '0')}] ${item.url} -> ${detail}`);
  }
  console.log(`\n图墙已生成：${join(outDir, 'board.png')}\n清单文件：${join(outDir, 'board.json')}`);
}

const isCli = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);
if (isCli) {
  main().catch((error) => {
    console.error(`scout-board.mjs 出错：${error.message}`);
    process.exit(2);
  });
}

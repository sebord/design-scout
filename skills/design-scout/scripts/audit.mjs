#!/usr/bin/env node
// design-scout 检查脚本：检查总览页或方向文件里能用程序判断的部分。
// 只依赖 Node 标准库。用法：node audit.mjs <index.html | direction-x.html>
//   <html data-direction-file="x"> 的文件按 references/fidelity.md 查完成度；其余按总览页查。
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { commonChecks, contrastChecks, readTokens, styleText, visibleText } from './audit-lib.mjs';
import { auditDirectionFile } from './audit-fidelity.mjs';

const MIN_DIRECTIONS = 3;
const MAX_DIRECTIONS = 5;
const MIN_PRIMARY_TEXT_CHARS = 200;
const MIN_SOURCE_LINKS = 10;

function auditInlineDirection(css, id, body) {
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
  results.push(...contrastChecks(readTokens(css, `\\[data-direction=["']${id}["']\\]`), `方向 ${id}`));
  return results;
}

function auditIndex(html, file) {
  const css = styleText(html);
  const results = [...commonChecks(html)];
  results.push([/data-brief/.test(html), '有定题页（data-brief）']);

  const inline = [...html.matchAll(/<section\b[^>]*data-direction=["']([^"']+)["'][^>]*>([\s\S]*?)<\/section>/g)];
  const linked = [...html.matchAll(/<a\b[^>]*data-direction-link=["']([^"']+)["'][^>]*>/g)];
  const ids = new Set([...inline.map((m) => m[1]), ...linked.map((m) => m[1])]);
  const countOk = ids.size >= MIN_DIRECTIONS && ids.size <= MAX_DIRECTIONS;
  results.push([countOk, `方向数量 ${ids.size}（要 ${MIN_DIRECTIONS} 到 ${MAX_DIRECTIONS} 个；页内 section 或 data-direction-link 链接）`]);
  for (const [, id, body] of inline) results.push(...auditInlineDirection(css, id, body));
  for (const [tag, id] of linked) {
    const href = /href=["']([^"']+\.html)["']/.exec(tag);
    const exists = href && existsSync(resolve(dirname(file), href[1]));
    results.push([Boolean(exists), href ? `方向 ${id}：方向文件 ${href[1]} ${exists ? '存在' : '还不存在'}` : `方向 ${id}：链接要指向一个 .html 方向文件`]);
  }
  if (inline.length) {
    results.push([false, '方向写在总览页里：每个方向仍要达到成品级，建议拆成方向文件后分别跑 audit（见 references/directions-spec.md）']);
  }

  const sources = /<section\b[^>]*data-sources[^>]*>([\s\S]*?)<\/section>/.exec(html);
  const linkCount = sources ? (sources[1].match(/<a\b[^>]*href=["']https?:\/\//g) ?? []).length : 0;
  results.push([linkCount >= MIN_SOURCE_LINKS, `来源页列了 ${linkCount} 个参考网址（至少 ${MIN_SOURCE_LINKS}）`]);
  results.push([!(sources && /href=["']https?:\/\/(www\.)?example\.(com|org)/.test(sources[1])), '来源页的网址是真实看过的参考，不是 example.com']);
  return results;
}

function main() {
  const file = process.argv[2];
  if (!file) {
    console.error('用法：audit.mjs <index.html | direction-x.html>');
    process.exit(2);
  }
  const html = readFileSync(file, 'utf8');
  const directionFile = /<html\b[^>]*data-direction-file=["']([^"']+)["']/i.exec(html);
  const results = directionFile ? auditDirectionFile(html, directionFile[1]) : auditIndex(html, file);
  for (const [pass, message] of results) console.log(`${pass ? '✓' : '✗'} ${message}`);
  const failed = results.filter(([pass]) => !pass).length;
  const tail = '好不好看、方向之间是否拉开，这个脚本查不了：截图、逐帧录动效（motion.mjs），再请人看。';
  console.log(failed ? `\n${failed} 项没过。${tail}` : `\n能用程序查的都过了。${tail}`);
  process.exit(failed ? 1 : 0);
}

try {
  main();
} catch (error) {
  console.error(`audit.mjs 出错：${error.message}`);
  process.exit(2);
}

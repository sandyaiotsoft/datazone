#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { buildSite } from './lib/build.mjs';
import { startStaticServer } from '../scripts/serve.mjs';

const rootDir = process.cwd();
const outDir = 'dist';
const port = Number(process.env.PORT || 4173);

function build() {
  const started = performance.now();
  try {
    const stats = buildSite({ rootDir, outDir, log: () => {} });
    for (const warning of stats.warnings) console.warn(`! ${warning}`);
    console.log(
      `[${new Date().toLocaleTimeString('zh-CN', { hour12: false })}] 已重建：${stats.posts} 篇已发布，` +
        `${stats.drafts} 篇草稿，${stats.scheduled.length} 篇待发布，${Math.round(performance.now() - started)} ms`,
    );
  } catch (error) {
    console.error(`重建失败：${error.message}`);
  }
}

build();
const { url } = await startStaticServer({ root: path.join(rootDir, outDir), port });
console.log(`监听内容目录与 public/ 的变化。修改 src/ 下的模板或样式后请重启本命令。`);

let timer = null;
function scheduleBuild() {
  clearTimeout(timer);
  timer = setTimeout(build, 150);
}

const watchers = [];
for (const target of ['content', 'public', 'site.config.json']) {
  const absolute = path.join(rootDir, target);
  if (!fs.existsSync(absolute)) continue;
  try {
    const stat = fs.statSync(absolute);
    const watcher = fs.watch(absolute, { recursive: stat.isDirectory() }, () => scheduleBuild());
    watchers.push(watcher);
  } catch {
    // Platforms without recursive fs.watch still get site.config.json and top-level content dirs.
    const watcher = fs.watch(path.dirname(absolute), (event, name) => {
      if (!name || path.basename(name) === target) scheduleBuild();
    });
    watchers.push(watcher);
  }
}

process.on('SIGINT', () => {
  for (const watcher of watchers) watcher.close();
  console.log(`\n已停止。预览地址：${url}`);
  process.exit(0);
});

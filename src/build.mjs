#!/usr/bin/env node
import { buildSite } from './lib/build.mjs';

const started = performance.now();

function parseNow(value) {
  if (!value) return new Date();
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error(`BLOG_NOW 不是有效时间：${value}`);
  return date;
}

try {
  const args = process.argv.slice(2);
  const outDir = args.find((arg) => !arg.startsWith('--')) || 'dist';
  const strict = args.includes('--strict');
  const stats = buildSite({
    rootDir: process.cwd(),
    outDir,
    strict,
    now: parseNow(process.env.BLOG_NOW),
    log: (message) => console.log(message),
  });
  for (const warning of stats.warnings) console.warn(`! ${warning}`);
  if (stats.scheduled.length) {
    const dates = stats.scheduled.map((item) => `${item.slug} (${item.date})`).join(', ');
    console.log(`待发布：${dates}`);
  }
  console.log(`完成，用时 ${Math.round(performance.now() - started)} ms`);
} catch (error) {
  console.error(`构建失败：${error.message}`);
  process.exitCode = 1;
}

#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { SLUG_RE } from '../shared/frontmatter.mjs';

const args = process.argv.slice(2);
let slug = null;
const rest = [];
for (let index = 0; index < args.length; index += 1) {
  if (args[index] === '--slug') {
    slug = args[index + 1];
    index += 1;
  } else {
    rest.push(args[index]);
  }
}
const title = rest.join(' ').trim();
if (!title) {
  console.error('用法：npm run new -- "文章标题" [--slug my-post-slug]');
  console.error('标题含中文时请用 --slug 指定英文短横线 slug，例如：npm run new -- "我的第一篇文章" --slug my-first-post');
  process.exit(1);
}

if (slug == null) {
  slug = title
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}
if (!slug || !SLUG_RE.test(slug) || slug.length > 80) {
  const now = new Date();
  const compact = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  slug = `post-${compact}`;
  console.log(`未得到可用的英文 slug，已改用 ${slug}；也可以用 --slug 自定义。`);
}

const postsDir = path.join(process.cwd(), 'content', 'posts');
fs.mkdirSync(postsDir, { recursive: true });
let file = path.join(postsDir, `${slug}.md`);
let suffix = 2;
while (fs.existsSync(file)) {
  file = path.join(postsDir, `${slug}-${suffix}.md`);
  suffix += 1;
}
const finalSlug = path.basename(file, '.md');
const nowIso = new Date().toISOString();
const quote = (value) => JSON.stringify(value);
const content = [
  '---',
  `title: ${quote(title)}`,
  `date: ${nowIso}`,
  `summary: "待补充：用一到两句话说明这篇文章回答了什么，这段文字会作为摘要、SEO 描述与 llms.txt 条目。"`,
  'tags: []',
  'keyPoints: []',
  'draft: true',
  '---',
  '',
  '## 开头',
  '',
  '在这里写正文。',
  '',
  '## 小节',
  '',
  '写完后把 frontmatter 里的 `draft: true` 删掉或改成 `false`，再运行 `npm run build`。',
  '',
].join('\n');
fs.writeFileSync(file, content, 'utf8');
console.log(`已创建 ${path.relative(process.cwd(), file)}（slug: ${finalSlug}，draft: true）`);
console.log('编辑 summary / 正文后去掉 draft，再运行 npm run build。');

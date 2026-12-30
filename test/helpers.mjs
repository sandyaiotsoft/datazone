import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { serializeMarkdown } from '../shared/frontmatter.mjs';

export function makeTempDir(prefix = 'datazone-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

export function baseConfig(overrides = {}) {
  return {
    title: '测试博客',
    latinTitle: 'TESTBLOG',
    subtitle: '测试副标题',
    tagline: '写给测试，也写给断言。',
    description: '这是一个用于自动化测试的静态博客。',
    url: 'https://test.example',
    language: 'zh-CN',
    locale: 'zh_CN',
    timezone: 'Asia/Shanghai',
    author: { name: '测试者', bio: '负责写测试的人。', email: '', url: '' },
    postsPerPage: 10,
    ...overrides,
  };
}

export function postData(overrides = {}) {
  return {
    title: '测试文章',
    date: '2026-01-02T09:00:00+08:00',
    summary: '这是一段用于测试的摘要，说明文章回答了什么。',
    tags: ['测试', '工程'],
    keyPoints: ['第一条要点。', '第二条要点。'],
    ...overrides,
  };
}

export const DEFAULT_BODY = `## 第一节

这是第一节的正文，包含一个[安全的链接](https://example.com/docs)。

## 第二节

- 列表一
- 列表二

\`\`\`js
const answer = 42;
\`\`\`
`;

/** Create a temporary blog project on disk. */
export function createSiteFixture({ config = {}, posts = [], pages = [], publicFiles = {} } = {}) {
  const dir = makeTempDir('datazone-site-');
  fs.writeFileSync(path.join(dir, 'site.config.json'), JSON.stringify(baseConfig(config), null, 2));
  fs.mkdirSync(path.join(dir, 'content', 'posts'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'content', 'pages'), { recursive: true });
  for (const post of posts) {
    const slug = post.slug;
    const source = post.source ?? serializeMarkdown(post.data ?? postData(), post.body ?? DEFAULT_BODY, { type: 'post' });
    fs.writeFileSync(path.join(dir, 'content', 'posts', `${slug}.md`), source);
    for (const [name, content] of Object.entries(post.assets || {})) {
      const target = path.join(dir, 'content', 'posts', slug, name);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content);
    }
  }
  for (const page of pages) {
    const source = page.source ?? serializeMarkdown(page.data ?? { title: page.title || '关于' }, page.body ?? '## 页面正文\n\n页面内容。', { type: 'page' });
    fs.writeFileSync(path.join(dir, 'content', 'pages', `${page.slug}.md`), source);
  }
  for (const [name, content] of Object.entries(publicFiles)) {
    const target = path.join(dir, 'public', name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
  return {
    dir,
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

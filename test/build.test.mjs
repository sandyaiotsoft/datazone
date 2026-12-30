import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildSite } from '../src/lib/build.mjs';
import { DEFAULT_BODY, createSiteFixture, postData } from './helpers.mjs';

const NOW = new Date('2026-01-15T00:00:00Z');

function read(root, relative) {
  return fs.readFileSync(path.join(root, relative), 'utf8');
}

function makeFixture(extra = {}) {
  return createSiteFixture({
    config: { postsPerPage: 1, ...extra.config },
    posts: [
      {
        slug: 'alpha',
        data: postData({
          title: 'Alpha 文章',
          date: '2026-01-02T09:00:00+08:00',
          updated: '2026-01-04T10:00:00+08:00',
          tags: ['工程', '写作'],
          keyPoints: ['要点甲', '要点乙'],
          sources: [{ title: '示例来源', url: 'https://example.com/source' }],
        }),
        body: `${DEFAULT_BODY}\n<script>alert("x")</script>\n\n[bad](javascript:alert(1))\n\n![图](./figure.png)\n`,
        assets: { 'figure.png': 'fake-image' },
      },
      {
        slug: 'delta',
        data: postData({ title: 'Delta 文章', date: '2025-12-31T09:00:00+08:00', tags: ['写作'], summary: '更早的一篇文章。' }),
        body: '## 旧文章\n\n旧正文。\n',
      },
      {
        slug: 'beta',
        data: postData({ title: 'Beta 未来文章', date: '2026-02-01T09:00:00+08:00', tags: ['未来'] }),
        body: '## 未来\n\n还没到时间。\n',
      },
      {
        slug: 'gamma',
        data: postData({ title: 'Gamma 草稿', date: '2026-01-03T09:00:00+08:00', tags: ['草稿'], draft: true }),
        body: '## 草稿\n\n草稿内容。\n',
      },
    ],
    pages: [{ slug: 'about', data: { title: '关于测试', summary: '关于页摘要', updated: '2026-01-10T09:00:00+08:00' }, body: '## 关于\n\n页面正文。\n' }],
    publicFiles: { 'assets/custom.txt': 'public asset', 'CNAME': 'test.example' },
    ...extra,
  });
}

test('buildSite publishes only non-draft posts whose date has arrived', () => {
  const fixture = makeFixture();
  try {
    const stats = buildSite({ rootDir: fixture.dir, outDir: 'dist', now: NOW });
    const out = path.join(fixture.dir, 'dist');
    assert.equal(stats.posts, 2);
    assert.equal(stats.drafts, 1);
    assert.deepEqual(stats.scheduled.map((item) => item.slug), ['beta']);
    assert.equal(stats.tags, 2);
    assert.equal(stats.totalPages, 2);

    const home = read(out, 'index.html');
    assert.ok(home.includes('Alpha 文章'));
    assert.ok(!home.includes('Beta 未来文章'));
    assert.ok(!home.includes('Gamma 草稿'));

    assert.ok(fs.existsSync(path.join(out, 'posts', 'alpha', 'index.html')));
    assert.ok(fs.existsSync(path.join(out, 'posts', 'delta', 'index.html')));
    assert.ok(!fs.existsSync(path.join(out, 'posts', 'beta')));
    assert.ok(!fs.existsSync(path.join(out, 'posts', 'gamma')));
    assert.ok(!fs.existsSync(path.join(out, 'tags', '未来', 'index.html')));
    assert.ok(!fs.existsSync(path.join(out, 'tags', '草稿', 'index.html')));

    for (const name of ['sitemap.xml', 'feed.xml', 'llms.txt', 'llms-full.txt', 'robots.txt']) {
      const text = read(out, name);
      assert.ok(!text.includes('Beta 未来文章'), `${name} leaked a scheduled post`);
      assert.ok(!text.includes('Gamma 草稿'), `${name} leaked a draft`);
      assert.ok(!text.includes('还没有到时间'), `${name} leaked scheduled body`);
    }
  } finally {
    fixture.cleanup();
  }
});

test('scheduled and draft posts appear once their time has arrived and they are not drafts', () => {
  const fixture = makeFixture();
  try {
    const later = new Date('2026-02-02T00:00:00Z');
    const stats = buildSite({ rootDir: fixture.dir, outDir: 'dist', now: later });
    assert.equal(stats.posts, 3);
    assert.equal(stats.drafts, 1);
    assert.deepEqual(stats.scheduled, []);
    const out = path.join(fixture.dir, 'dist');
    assert.ok(fs.existsSync(path.join(out, 'posts', 'beta', 'index.html')));
    assert.ok(read(out, 'sitemap.xml').includes('/posts/beta/'));
    assert.ok(!fs.existsSync(path.join(out, 'posts', 'gamma', 'index.html')));
  } finally {
    fixture.cleanup();
  }
});

test('pagination produces page/2 and correct previous/next links', () => {
  const fixture = makeFixture();
  try {
    const stats = buildSite({ rootDir: fixture.dir, outDir: 'dist', now: NOW });
    const out = path.join(fixture.dir, 'dist');
    assert.equal(stats.totalPages, 2);
    const page2 = read(out, 'page/2/index.html');
    assert.ok(page2.includes('Delta 文章'));
    assert.ok(!page2.includes('id="latest-title"'));
    assert.ok(page2.includes('href="/"') && page2.includes('rel="prev"'));
    const home = read(out, 'index.html');
    assert.ok(home.includes('href="/page/2/"'));
    assert.ok(home.includes('rel="next"'));
    assert.ok(home.includes('第 1 / 2 页'));
    assert.ok(read(out, 'sitemap.xml').includes('/page/2/'));
  } finally {
    fixture.cleanup();
  }
});

test('post HTML includes SEO, GEO and security essentials', () => {
  const fixture = makeFixture();
  try {
    buildSite({ rootDir: fixture.dir, outDir: 'dist', now: NOW });
    const out = path.join(fixture.dir, 'dist');
    const html = read(out, 'posts/alpha/index.html');

    assert.ok(html.includes('<link rel="canonical" href="https://test.example/posts/alpha/">'));
    assert.ok(html.includes('<meta property="og:type" content="article">'));
    assert.ok(html.includes('<meta property="og:image" content="https://test.example/assets/og-default.png">'));
    assert.ok(html.includes('name="robots" content="index, follow'));
    assert.ok(html.includes('rel="alternate" type="application/rss+xml"'));
    assert.ok(html.includes('<link rel="alternate" type="text/markdown" title="Markdown 原文" href="/posts/alpha/index.md">'));
    assert.ok(html.includes('<meta http-equiv="Content-Security-Policy"'));
    assert.ok(html.includes('文 / 测试者'));
    assert.ok(html.includes('本文要点'));
    assert.ok(html.includes('要点甲'));
    assert.ok(html.includes('示例来源'));
    assert.ok(html.includes('更新于'));
    assert.ok(!html.includes('<script>alert'));
    assert.ok(html.includes('&lt;script&gt;alert'));
    assert.ok(!html.includes('href="javascript:'));

    const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
    assert.equal(scripts.length, 2);
    for (const script of scripts) assert.match(script[1], /type="application\/ld\+json"/);
    const types = scripts.map((script) => JSON.parse(script[2])['@type']);
    assert.deepEqual(types, ['BlogPosting', 'BreadcrumbList']);
    const article = JSON.parse(scripts[0][2]);
    assert.equal(article.headline, 'Alpha 文章');
    assert.equal(article.description, '这是一段用于测试的摘要，说明文章回答了什么。');
    assert.equal(article.dateModified, '2026-01-04T02:00:00.000Z');
    assert.equal(article.author.name, '测试者');
    assert.equal(article.inLanguage, 'zh-CN');
    assert.ok(Array.isArray(article.image));
    assert.ok(article.timeRequired.startsWith('PT'));

    assert.ok(fs.existsSync(path.join(out, 'assets', 'custom.txt')));
    assert.ok(fs.existsSync(path.join(out, 'CNAME')));
    assert.ok(fs.existsSync(path.join(out, '.nojekyll')));
    assert.ok(fs.existsSync(path.join(out, 'posts', 'alpha', 'figure.png')));
  } finally {
    fixture.cleanup();
  }
});

test('home, archive, tags, about, feeds, sitemap and llms files are generated consistently', () => {
  const fixture = makeFixture();
  try {
    buildSite({ rootDir: fixture.dir, outDir: 'dist', now: NOW });
    const out = path.join(fixture.dir, 'dist');

    const home = read(out, 'index.html');
    const homeJsonLd = [...home.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    assert.deepEqual(homeJsonLd.map((item) => item['@type']), ['WebSite', 'Blog']);
    assert.ok(home.includes('href="/tags/'));

    const archive = read(out, 'archive/index.html');
    assert.ok(archive.includes('2026') && archive.includes('2025'));
    assert.ok(archive.includes('Alpha 文章') && archive.includes('Delta 文章'));
    assert.ok(!archive.includes('Beta 未来文章'));

    const tagsIndex = read(out, 'tags/index.html');
    assert.ok(tagsIndex.includes('工程') && tagsIndex.includes('写作'));
    assert.ok(!tagsIndex.includes('未来'));
    assert.ok(fs.existsSync(path.join(out, 'tags', '工程', 'index.html')));
    assert.ok(fs.existsSync(path.join(out, 'tags', '写作', 'index.html')));

    const about = read(out, 'about/index.html');
    assert.ok(about.includes('关于测试') && about.includes('页面正文'));
    assert.ok(about.includes('<link rel="canonical" href="https://test.example/about/">'));

    const feed = read(out, 'feed.xml');
    assert.equal((feed.match(/<item>/g) || []).length, 2);
    assert.ok(feed.includes('<link>https://test.example/posts/alpha/</link>'));
    assert.ok(feed.includes('<pubDate>'));
    assert.ok(feed.includes('<content:encoded>'));
    assert.ok(feed.includes('https://test.example/posts/alpha/figure.png'));
    assert.ok(feed.includes('&lt;content:encoded&gt;') === false);

    const sitemap = read(out, 'sitemap.xml');
    for (const loc of [
      'https://test.example/',
      'https://test.example/posts/alpha/',
      'https://test.example/archive/',
      'https://test.example/tags/',
      'https://test.example/tags/%E5%B7%A5%E7%A8%8B/',
      'https://test.example/about/',
    ]) {
      assert.ok(sitemap.includes(`<loc>${loc}</loc>`), `sitemap missing ${loc}`);
    }
    assert.ok(!sitemap.includes('beta'));
    assert.ok(!sitemap.includes('gamma'));

    const robots = read(out, 'robots.txt');
    assert.ok(robots.includes('Sitemap: https://test.example/sitemap.xml'));
    assert.ok(robots.includes('User-agent: GPTBot'));
    assert.ok(robots.includes('Allow: /'));

    const llms = read(out, 'llms.txt');
    assert.ok(llms.startsWith('# 测试博客'));
    assert.ok(llms.includes('[Alpha 文章](https://test.example/posts/alpha/)'));
    assert.ok(llms.includes('https://test.example/posts/alpha/index.md'));
    assert.ok(!llms.includes('Beta'));

    const llmsFull = read(out, 'llms-full.txt');
    assert.ok(llmsFull.includes('# 1. Alpha 文章'));
    assert.ok(llmsFull.includes('这是第一节的正文'));
    assert.ok(!llmsFull.includes('还没到时间'));

    const mirror = read(out, 'posts/alpha/index.md');
    assert.ok(mirror.startsWith('# Alpha 文章'));
    assert.ok(mirror.includes('- 原文：https://test.example/posts/alpha/'));
    assert.ok(mirror.includes('## 第一节'));

    const notFound = read(out, '404.html');
    assert.ok(notFound.includes('noindex, follow'));
    assert.ok(!notFound.includes('<link rel="canonical"'));
  } finally {
    fixture.cleanup();
  }
});

test('robots.txt opts AI crawlers out when geo.allowAiCrawlers is false', () => {
  const fixture = makeFixture({ config: { geo: { allowAiCrawlers: false } } });
  try {
    buildSite({ rootDir: fixture.dir, outDir: 'dist', now: NOW });
    const robots = read(path.join(fixture.dir, 'dist'), 'robots.txt');
    assert.ok(robots.includes('User-agent: GPTBot\nDisallow: /'));
    assert.ok(robots.includes('User-agent: *\nAllow: /'));
  } finally {
    fixture.cleanup();
  }
});

test('buildSite warns about placeholder domains and rejects unsafe output directories', () => {
  const fixture = makeFixture({ config: { url: 'https://blog.example.com' } });
  try {
    const stats = buildSite({ rootDir: fixture.dir, outDir: 'dist', now: NOW });
    assert.equal(stats.warnings.length, 1);
    assert.match(stats.warnings[0], /占位域名/);
    assert.throws(() => buildSite({ rootDir: fixture.dir, outDir: '..', now: NOW }), /输出目录/);
    assert.throws(() => buildSite({ rootDir: fixture.dir, outDir: '.', now: NOW }), /输出目录/);
  } finally {
    fixture.cleanup();
  }
});

test('strict mode refuses to build with a placeholder domain', () => {
  const placeholder = makeFixture({ config: { url: 'https://blog.example.com' } });
  const real = makeFixture({ config: { url: 'https://my-blog.test' } });
  try {
    assert.throws(() => buildSite({ rootDir: placeholder.dir, outDir: 'dist', now: NOW, strict: true }), /占位域名/);
    const stats = buildSite({ rootDir: real.dir, outDir: 'dist', now: NOW, strict: true });
    assert.equal(stats.warnings.length, 0);
  } finally {
    placeholder.cleanup();
    real.cleanup();
  }
});

test('a project-site base path is applied to links, assets, canonical URLs and feeds', () => {
  const fixture = createSiteFixture({
    config: { url: 'https://test.example/datazone/' },
    posts: [
      {
        slug: 'alpha',
        body: '## 标题\n\n[归档](/archive/) 与 [标签](/tags/工程/)。\n\n![图](./figure.png)\n',
        assets: { 'figure.png': 'fake' },
      },
    ],
  });
  try {
    buildSite({ rootDir: fixture.dir, outDir: 'dist', now: NOW });
    const out = path.join(fixture.dir, 'dist');
    const home = read(out, 'index.html');
    assert.ok(home.includes('<link rel="canonical" href="https://test.example/datazone/">'));
    assert.ok(home.includes('href="/datazone/assets/style.css"'));
    assert.ok(home.includes('href="/datazone/feed.xml"'));
    assert.ok(home.includes('href="/datazone/posts/alpha/"'));
    const post = read(out, 'posts/alpha/index.html');
    assert.ok(post.includes('<link rel="canonical" href="https://test.example/datazone/posts/alpha/">'));
    assert.ok(post.includes('href="/datazone/archive/"'));
    assert.ok(post.includes('href="/datazone/tags/%E5%B7%A5%E7%A8%8B/"'));
    assert.ok(post.includes('src="./figure.png"'));
    assert.ok(!post.includes('href="/datazone/datazone/'));
    assert.ok(post.includes('"@id":"https://test.example/datazone/posts/alpha/#article"'));
    const sitemap = read(out, 'sitemap.xml');
    assert.ok(sitemap.includes('<loc>https://test.example/datazone/posts/alpha/</loc>'));
    assert.ok(sitemap.includes('<loc>https://test.example/datazone/</loc>'));
    const llms = read(out, 'llms.txt');
    assert.ok(llms.includes('(https://test.example/datazone/posts/alpha/)'));
    assert.ok(llms.includes('https://test.example/datazone/posts/alpha/index.md'));
    const mirror = read(out, 'posts/alpha/index.md');
    assert.ok(mirror.includes('[归档](/datazone/archive/)'));
    const llmsFull = read(out, 'llms-full.txt');
    assert.ok(llmsFull.includes('[归档](/datazone/archive/)'));
    const robots = read(out, 'robots.txt');
    assert.ok(robots.includes('Sitemap: https://test.example/datazone/sitemap.xml'));
  } finally {
    fixture.cleanup();
  }
});

test('content validation failures are reported with the file and field', () => {
  const fixture = createSiteFixture({
    posts: [{ slug: 'bad', source: '---\ntitle: 缺少日期\nsummary: 只有摘要\n---\n\n正文\n' }],
  });
  try {
    assert.throws(
      () => buildSite({ rootDir: fixture.dir, outDir: 'dist', now: NOW }),
      (error) => {
        assert.match(error.message, /content\/posts\/bad\.md/);
        assert.match(error.message, /date: 必填/);
        return true;
      },
    );
  } finally {
    fixture.cleanup();
  }
});

test('an empty blog still builds a usable home page and feeds', () => {
  const fixture = createSiteFixture({});
  try {
    const stats = buildSite({ rootDir: fixture.dir, outDir: 'dist', now: NOW });
    assert.equal(stats.posts, 0);
    const out = path.join(fixture.dir, 'dist');
    assert.ok(read(out, 'index.html').includes('还没有文章'));
    assert.ok(read(out, 'feed.xml').includes('<channel>'));
    assert.ok(read(out, 'sitemap.xml').includes('https://test.example/'));
    assert.ok(read(out, 'llms.txt').includes('暂无已发布文章'));
  } finally {
    fixture.cleanup();
  }
});

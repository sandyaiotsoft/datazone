import fs from 'node:fs';
import path from 'node:path';
import { loadContent } from './content.mjs';
import { absoluteUrl, loadSiteConfig } from './config.mjs';
import {
  renderArchivePage,
  renderHomePage,
  renderPage,
  renderPostPage,
  renderTagPage,
  renderTagsIndexPage,
  render404Page,
} from './templates.mjs';
import {
  renderLlmsFull,
  renderLlmsTxt,
  renderPostMarkdown,
  renderRobots,
  renderRss,
  renderSitemap,
} from './feeds.mjs';
import { renderMarkdown } from './markdown.mjs';
import { applyBasePath, countReadable, readingMinutes, resolvePostAsset, tagSlug } from './utils.mjs';

function copyDir(source, destination, { skipExisting = false } = {}) {
  if (!fs.existsSync(source) || !fs.statSync(source).isDirectory()) return;
  fs.mkdirSync(destination, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    if (entry.name === '.DS_Store' || entry.name === 'Thumbs.db') continue;
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) {
      copyDir(from, to, { skipExisting });
    } else if (entry.isFile()) {
      if (skipExisting && fs.existsSync(to)) continue;
      fs.copyFileSync(from, to);
    }
  }
}

function directorySize(directory) {
  let total = 0;
  let files = 0;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      const nested = directorySize(target);
      total += nested.bytes;
      files += nested.files;
    } else if (entry.isFile()) {
      total += fs.statSync(target).size;
      files += 1;
    }
  }
  return { bytes: total, files };
}

export function buildSite({
  rootDir = process.cwd(),
  outDir = 'dist',
  now = new Date(),
  strict = false,
  log = () => {},
} = {}) {
  const site = loadSiteConfig(rootDir);
  const nowDate = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(nowDate.getTime())) throw new Error('构建时间无效');
  const nowMs = nowDate.getTime();

  const { posts, pages } = loadContent(rootDir);
  const warnings = [];
  if (site.isPlaceholderUrl) {
    warnings.push(
      `site.config.json 仍在使用占位域名 ${new URL(site.url).host}；部署前请改成真实域名，否则 canonical、RSS、sitemap 会指向错误地址。`,
    );
    if (strict) {
      throw new Error(warnings[warnings.length - 1]);
    }
  }

  const visible = posts
    .filter((post) => !post.draft && post.date.getTime() <= nowMs)
    .sort((a, b) => b.date.getTime() - a.date.getTime() || a.slug.localeCompare(b.slug));
  const drafts = posts.filter((post) => post.draft);
  const scheduled = posts
    .filter((post) => !post.draft && post.date.getTime() > nowMs)
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  const ascending = [...visible].sort(
    (a, b) => a.date.getTime() - b.date.getTime() || a.slug.localeCompare(b.slug),
  );
  ascending.forEach((post, index) => {
    post.issue = index + 1;
  });

  for (const post of visible) {
    post.url = `/posts/${post.slug}/`;
    post.canonical = absoluteUrl(site, post.url);
    post.markdownUrl = `/posts/${post.slug}/index.md`;
    const { html, toc } = renderMarkdown(post.body);
    post.html = applyBasePath(html, site.basePath);
    post.toc = toc;
    post.readingMinutes = readingMinutes(post.body);
    const counted = countReadable(post.body);
    post.wordCount = counted.cjk + counted.latin;
    post.image = resolvePostAsset(site, post, post.cover);
    post.updatedDate = post.updatedDate || post.date;
  }
  visible.forEach((post, index) => {
    post.prev = visible[index - 1] || null;
    post.next = visible[index + 1] || null;
  });
  for (const post of visible) {
    const tags = new Set(post.tags);
    post.related = visible
      .filter((candidate) => candidate.slug !== post.slug)
      .map((candidate) => ({
        post: candidate,
        shared: candidate.tags.filter((tag) => tags.has(tag)).length,
      }))
      .filter((item) => item.shared > 0)
      .sort(
        (a, b) =>
          b.shared - a.shared ||
          b.post.date.getTime() - a.post.date.getTime() ||
          a.post.slug.localeCompare(b.post.slug),
      )
      .slice(0, 3)
      .map((item) => item.post);
  }

  for (const page of pages) {
    page.url = `/${page.slug}/`;
    page.canonical = absoluteUrl(site, page.url);
    const { html, toc } = renderMarkdown(page.body);
    page.html = applyBasePath(html, site.basePath);
    page.toc = toc;
  }

  const tagMap = new Map();
  for (const post of visible) {
    for (const tag of post.tags) {
      const slug = tagSlug(tag);
      if (!tagMap.has(slug)) {
        tagMap.set(slug, { name: tag, slug, url: `/tags/${slug}/`, posts: [] });
      }
      const entry = tagMap.get(slug);
      if (!entry.posts.includes(post)) entry.posts.push(post);
    }
  }
  const tags = [...tagMap.values()].sort(
    (a, b) => b.posts.length - a.posts.length || a.name.localeCompare(b.name, 'zh-CN'),
  );
  for (const tag of tags) {
    tag.posts.sort((a, b) => b.date.getTime() - a.date.getTime() || a.slug.localeCompare(b.slug));
    tag.canonical = absoluteUrl(site, tag.url);
  }

  const resolvedRoot = path.resolve(rootDir);
  const resolvedOut = path.resolve(rootDir, outDir);
  const relativeOut = path.relative(resolvedRoot, resolvedOut);
  if (!relativeOut || relativeOut.startsWith('..') || path.isAbsolute(relativeOut)) {
    throw new Error('输出目录必须是项目目录内部的一个子目录（例如 dist）');
  }
  fs.rmSync(resolvedOut, { recursive: true, force: true });
  fs.mkdirSync(resolvedOut, { recursive: true });

  const write = (relativePath, content) => {
    const target = path.join(resolvedOut, relativePath);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, 'utf8');
  };

  copyDir(path.join(rootDir, 'public'), resolvedOut);
  for (const post of visible) {
    const bundle = path.join(rootDir, 'content', 'posts', post.slug);
    if (fs.existsSync(bundle) && fs.statSync(bundle).isDirectory()) {
      copyDir(bundle, path.join(resolvedOut, 'posts', post.slug), { skipExisting: true });
    }
  }

  const totalPages = Math.max(1, Math.ceil(visible.length / site.postsPerPage));
  for (let page = 1; page <= totalPages; page += 1) {
    const slice = visible.slice((page - 1) * site.postsPerPage, page * site.postsPerPage);
    const featured = page === 1 ? visible[0] || null : null;
    const logPosts = page === 1 && featured ? slice.slice(1) : slice;
    const html = renderHomePage({
      site,
      page,
      totalPages,
      posts: logPosts,
      featured,
      totalPosts: visible.length,
      now: nowDate,
    });
    write(page === 1 ? 'index.html' : `page/${page}/index.html`, html);
  }

  for (const post of visible) {
    write(
      `posts/${post.slug}/index.html`,
      renderPostPage({ site, post, related: post.related, now: nowDate }),
    );
    write(`posts/${post.slug}/index.md`, renderPostMarkdown(site, post));
  }

  write('archive/index.html', renderArchivePage({ site, posts: visible, now: nowDate }));
  write('tags/index.html', renderTagsIndexPage({ site, tags, now: nowDate }));
  for (const tag of tags) {
    write(
      `tags/${tag.slug}/index.html`,
      renderTagPage({ site, tag, now: nowDate }),
    );
  }
  for (const page of pages) {
    write(`${page.slug}/index.html`, renderPage({ site, page, now: nowDate }));
  }
  write('404.html', render404Page({ site, now: nowDate }));

  write('feed.xml', renderRss(site, visible, nowDate));
  write('sitemap.xml', renderSitemap(site, { posts: visible, pages, tags, totalPages, now: nowDate }));
  write('robots.txt', renderRobots(site));
  write('llms.txt', renderLlmsTxt(site, { posts: visible, pages, tags }));
  write('llms-full.txt', renderLlmsFull(site, visible, nowDate));
  write('.nojekyll', '');

  const counted = directorySize(resolvedOut);
  const stats = {
    rootDir: resolvedRoot,
    outDir: resolvedOut,
    posts: visible.length,
    drafts: drafts.length,
    scheduled: scheduled.map((post) => ({ slug: post.slug, date: post.dateText })),
    pages: pages.length,
    tags: tags.length,
    totalPages,
    files: counted.files,
    bytes: counted.bytes,
    warnings,
    visiblePosts: visible,
    tagsList: tags,
  };
  log(
    `已构建 ${visible.length} 篇文章（草稿 ${drafts.length}，待发布 ${scheduled.length}），${counted.files} 个文件，${(counted.bytes / 1024).toFixed(1)} KB → ${path.relative(resolvedRoot, resolvedOut) || resolvedOut}`,
  );
  return stats;
}

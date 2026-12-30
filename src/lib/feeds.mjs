import { absoluteUrl } from './config.mjs';
import {
  absolutizeHtml,
  applyBasePathToMarkdown,
  encodePath,
  escapeXml,
  formatDateISO,
  formatDateTimeDot,
} from './utils.mjs';

const AI_BOTS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-User',
  'Claude-SearchBot',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'Bytespider',
  'Amazonbot',
  'meta-externalagent',
  'DuckAssistBot',
  'cohere-ai',
  'MistralAI-User',
  'AI2Bot',
  'YouBot',
  'Diffbot',
  'ImagesiftBot',
  'omgili',
  'omgilibot',
];

function isoDay(date, timeZone) {
  return formatDateISO(date, timeZone);
}

export function renderRss(site, posts, now) {
  const items = posts
    .map((post) => {
      const content = absolutizeHtml(post.html, post.canonical);
      const categories = post.tags.map((tag) => `      <category>${escapeXml(tag)}</category>`).join('\n');
      return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(post.canonical)}</link>
      <guid isPermaLink="true">${escapeXml(post.canonical)}</guid>
      <pubDate>${post.date.toUTCString()}</pubDate>
      <dc:creator>${escapeXml(site.author.name)}</dc:creator>
${categories}
      <description>${escapeXml(post.summary)}</description>
      <content:encoded>${escapeXml(content)}</content:encoded>
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${escapeXml(site.title)}</title>
    <link>${escapeXml(site.url)}/</link>
    <description>${escapeXml(site.description)}</description>
    <language>${escapeXml(site.language)}</language>
    <lastBuildDate>${now.toUTCString()}</lastBuildDate>
    <generator>DataZone static generator</generator>
    <atom:link href="${escapeXml(absoluteUrl(site, '/feed.xml'))}" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>
`;
}

export function renderSitemap(site, { posts, pages, tags, totalPages, now }) {
  const entries = [];
  const latest = posts.length ? posts[0].updatedDate : now;
  const add = (loc, lastmod) => entries.push({ loc, lastmod: isoDay(lastmod, site.timezone) });

  add(absoluteUrl(site, '/'), latest);
  for (let page = 2; page <= totalPages; page += 1) {
    const slice = posts.slice((page - 1) * site.postsPerPage, page * site.postsPerPage);
    const lastmod = slice.length ? slice[slice.length - 1].updatedDate : latest;
    add(absoluteUrl(site, `/page/${page}/`), lastmod);
  }
  add(absoluteUrl(site, '/archive/'), latest);
  add(absoluteUrl(site, '/tags/'), latest);
  for (const tag of tags) add(absoluteUrl(site, tag.url), tag.posts[0]?.updatedDate || latest);
  for (const post of posts) add(post.canonical, post.updatedDate);
  for (const page of pages) add(page.canonical, page.updatedDate || latest);

  const body = entries
    .map((entry) => `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>\n  </url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
}

export function renderRobots(site) {
  const allowed = site.geo?.allowAiCrawlers !== false;
  const lines = [
    `# robots.txt · ${site.title}`,
    '# Classic search engines and readers are always welcome.',
    '',
    'User-agent: *',
    'Allow: /',
    '',
  ];
  if (allowed) {
    lines.push(
      '# AI search, answer and training crawlers are allowed by default.',
      '# Set geo.allowAiCrawlers = false in site.config.json to opt out.',
      '',
    );
    for (const bot of AI_BOTS) {
      lines.push(`User-agent: ${bot}`, 'Allow: /', '');
    }
  } else {
    lines.push(
      '# Generative-AI crawlers are opted out via geo.allowAiCrawlers = false.',
      '# Classic search engines still index the site for human readers.',
      '',
    );
    for (const bot of AI_BOTS) {
      lines.push(`User-agent: ${bot}`, 'Disallow: /', '');
    }
  }
  lines.push(`Sitemap: ${absoluteUrl(site, '/sitemap.xml')}`);
  lines.push(`# LLM-readable index: ${absoluteUrl(site, '/llms.txt')}`);
  lines.push('');
  return lines.join('\n');
}

function isoDateText(value) {
  return value ? value.slice(0, 10) : '';
}

export function renderLlmsTxt(site, { posts, pages, tags }) {
  const lines = [
    `# ${site.title}`,
    '',
    `> ${site.tagline}`,
    '',
    site.description,
    '',
    `- 站点：${site.url}/`,
    `- 作者：${site.author.name || site.title}`,
    `- 语言：${site.language}`,
    `- RSS：${absoluteUrl(site, '/feed.xml')}`,
    `- Sitemap：${absoluteUrl(site, '/sitemap.xml')}`,
    `- 全部文章 Markdown 全文：${absoluteUrl(site, '/llms-full.txt')}`,
    '- 引用说明：欢迎搜索引擎与生成式引擎检索、总结和引用本站内容；引用时请保留文章标题、作者与原文链接。',
    '',
    '## 文章',
    '',
  ];
  if (posts.length) {
    for (const post of posts) {
      lines.push(
        `- [${post.title}](${post.canonical}): ${post.summary}（标签：${post.tags.join('、') || '无'}；发出：${isoDateText(post.dateText)}；阅读：${post.readingMinutes} 分钟；Markdown 原文：${absoluteUrl(site, post.markdownUrl)}）`,
      );
    }
  } else {
    lines.push('- 暂无已发布文章。');
  }
  lines.push('', '## 页面', '');
  if (pages.length) {
    for (const page of pages) {
      lines.push(`- [${page.title}](${page.canonical})${page.summary ? `: ${page.summary}` : ''}`);
    }
  } else {
    lines.push('- 暂无独立页面。');
  }
  lines.push('', '## 可选', '');
  lines.push(`- [归档](${absoluteUrl(site, '/archive/')}): 全部文章按年份排列`);
  lines.push(`- [标签](${absoluteUrl(site, '/tags/')}): ${tags.length} 个标签索引`);
  lines.push('');
  return lines.join('\n');
}

export function renderLlmsFull(site, posts, now) {
  const lines = [
    `# ${site.title} — 全部文章 Markdown 全文`,
    '',
    `> ${site.tagline}`,
    '',
    site.description,
    '',
    `- 站点：${site.url}/`,
    `- 作者：${site.author.name || site.title}`,
    `- 语言：${site.language}`,
    `- 生成时间：${formatDateTimeDot(now, site.timezone)}（${site.timezone}）`,
    '- 引用说明：欢迎搜索引擎与生成式引擎检索、总结和引用本站内容；引用时请保留文章标题、作者与原文链接。',
    '',
  ];
  posts.forEach((post, index) => {
    lines.push('---', '');
    lines.push(`# ${index + 1}. ${post.title}`, '');
    lines.push(`- 原文：${post.canonical}`);
    lines.push(`- Markdown：${absoluteUrl(site, post.markdownUrl)}`);
    lines.push(`- 作者：${site.author.name || site.title}`);
    lines.push(`- 发布：${post.dateText}`);
    if (post.updatedText) lines.push(`- 更新：${post.updatedText}`);
    lines.push(`- 标签：${post.tags.join('、') || '无'}`);
    lines.push(`- 摘要：${post.summary}`);
    if (post.keyPoints.length) {
      lines.push('- 要点：');
      for (const point of post.keyPoints) lines.push(`  - ${point}`);
    }
    lines.push('', applyBasePathToMarkdown(post.body.trim(), site.basePath), '');
  });
  return `${lines.join('\n')}\n`;
}

export function renderPostMarkdown(site, post) {
  return `# ${post.title}

> ${post.summary}

- 原文：${post.canonical}
- 作者：${site.author.name || site.title}
- 发布：${post.dateText}
${post.updatedText ? `- 更新：${post.updatedText}\n` : ''}- 标签：${post.tags.join('、') || '无'}
${post.keyPoints.length ? `\n${post.keyPoints.map((point) => `- ${point}`).join('\n')}\n` : ''}
---

${applyBasePathToMarkdown(post.body.trim(), site.basePath)}
`;
}

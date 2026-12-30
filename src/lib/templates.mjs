import { absoluteUrl } from './config.mjs';
import {
  applyBasePath,
  encodePath,
  escapeHtml,
  formatDateDot,
  formatYear,
  isoDuration,
  jsonLdString,
  tagSlug,
} from './utils.mjs';

const esc = escapeHtml;
const padIssue = (issue) => String(issue).padStart(3, '0');
const tagUrl = (tag) => `/tags/${tagSlug(tag)}/`;

function navKey(href) {
  if (href === '/') return 'home';
  if (href.startsWith('/archive')) return 'archive';
  if (href.startsWith('/tags')) return 'tags';
  if (href.startsWith('/about')) return 'about';
  return '';
}

function isActiveNav(href, active) {
  if (!active) return false;
  const key = navKey(href);
  return key ? key === active : href === active;
}

function navHref(href) {
  return /^https?:\/\//i.test(href) ? href : encodePath(href);
}

function mainNav(site, active, variant = '') {
  const items = site.nav
    .map((item) => {
      const current = isActiveNav(item.href, active) ? ' aria-current="page"' : '';
      const external = /^https?:\/\//i.test(item.href) ? ' rel="noopener noreferrer"' : '';
      return `<li><a href="${esc(navHref(item.href))}"${current}${external}>${esc(item.label)}</a></li>`;
    })
    .join('');
  return `<nav class="main-nav ${variant}" aria-label="主导航"><ul>${items}</ul></nav>`;
}

function signalMark() {
  return `<svg class="signal-mark" viewBox="0 0 120 120" width="120" height="120" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.4"><path d="M40 104A24 24 0 0 0 16 80"/><path d="M56 104A40 40 0 0 0 16 64"/><path d="M72 104A56 56 0 0 0 16 48"/><path d="M88 104A72 72 0 0 0 16 32" opacity=".5"/></g><circle cx="16" cy="104" r="3.6" fill="currentColor"/></svg>`;
}

function taglineLines(text) {
  return esc(text).replace(/，\s*/, '，<br>');
}

function masthead(site) {
  return `<header class="masthead">
  <div class="wrap masthead__wrap">
    <div class="masthead__strip">
      <span class="mono-label">${esc(site.latinTitle)} / ${esc(site.subtitle)}</span>
      <div class="strip-links"><a href="/feed.xml">RSS</a><a href="/llms.txt">llms.txt</a><a href="/sitemap.xml">Sitemap</a></div>
    </div>
    <div class="masthead__main">
      <h1 class="masthead__brand"><a href="/" aria-label="${esc(site.title)} 首页">${esc(site.title)}</a></h1>
      <div class="masthead__aside">
        ${signalMark()}
        <p class="masthead__tagline">${taglineLines(site.tagline)}</p>
      </div>
    </div>
    <div class="masthead__navrow">
      ${mainNav(site, 'home')}
      <span class="masthead__motto">${esc(site.mastheadMotto || `${site.subtitle} · Markdown 自动发布`)}</span>
    </div>
  </div>
</header>`;
}

function topbar(site, active, progress = false) {
  return `<header class="topbar${progress ? ' topbar--reading' : ''}">
  <div class="wrap topbar__inner">
    <a class="topbar__brand" href="/" aria-label="${esc(site.title)} 首页"><span class="topbar__mark">${esc(site.title)}</span></a>
    ${mainNav(site, active, 'main-nav--compact')}
  </div>
  ${progress ? '<div class="reading-progress" aria-hidden="true"></div>' : ''}
</header>`;
}

function siteFooter(site, year) {
  const author = site.author.name ? `© ${year} ${esc(site.author.name)}` : `© ${year} ${esc(site.title)}`;
  return `<footer class="site-footer">
  <div class="wrap">
    <div class="site-footer__top">
      <div class="site-footer__id">
        <p class="site-footer__brand">${esc(site.title)} <span>${esc(site.latinTitle)}</span></p>
        <p class="site-footer__note">${esc(site.tagline)}</p>
      </div>
      <nav class="site-footer__links" aria-label="机器可读入口">
        <a href="/feed.xml">RSS</a>
        <a href="/sitemap.xml">Sitemap</a>
        <a href="/llms.txt">llms.txt</a>
        <a href="/llms-full.txt">llms-full.txt</a>
      </nav>
    </div>
    <div class="site-footer__bottom">
      <p>${author}</p>
      <p>纯静态 · 零客户端脚本 · Markdown 自动发布</p>
    </div>
  </div>
</footer>`;
}

function jsonLdScripts(items) {
  return items
    .filter(Boolean)
    .map((item) => `<script type="application/ld+json">${jsonLdString(item)}</script>`)
    .join('\n');
}

function siteImage(site) {
  const raw = site.seo.ogImage || '/assets/og-default.png';
  return /^https?:\/\//i.test(raw) ? raw : absoluteUrl(site, raw);
}

function authorUrl(site) {
  return site.author.url || absoluteUrl(site, '/about/');
}

function personRef(site) {
  return { '@type': 'Person', '@id': `${authorUrl(site)}#author`, name: site.author.name, url: authorUrl(site) };
}

function shell(site, meta, main, { year }) {
  const header = meta.header === 'masthead' ? masthead(site) : topbar(site, meta.active, meta.progress);
  const image = meta.image || siteImage(site);
  const verification = site.seo.verification || {};
  const verificationTags = [
    verification.google ? `<meta name="google-site-verification" content="${esc(verification.google)}">` : '',
    verification.bing ? `<meta name="msvalidate.01" content="${esc(verification.bing)}">` : '',
    verification.baidu ? `<meta name="baidu-site-verification" content="${esc(verification.baidu)}">` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const articleTags =
    meta.type === 'article'
      ? [
          meta.published ? `<meta property="article:published_time" content="${esc(meta.published)}">` : '',
          meta.modified ? `<meta property="article:modified_time" content="${esc(meta.modified)}">` : '',
          meta.author ? `<meta property="article:author" content="${esc(meta.author)}">` : '',
          ...(meta.tags || []).map((tag) => `<meta property="article:tag" content="${esc(tag)}">`),
        ]
          .filter(Boolean)
          .join('\n')
      : '';

  const html = `<!doctype html>
<html lang="${esc(site.language)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(meta.title)}</title>
<meta name="description" content="${esc(meta.description)}">
${meta.canonical ? `<link rel="canonical" href="${esc(meta.canonical)}">` : ''}
<meta name="robots" content="${meta.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#f1f2ec" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0e1411" media="(prefers-color-scheme: dark)">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' https: data:; style-src 'self'; font-src 'self'; script-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'">
<meta name="generator" content="DataZone static generator">
${verificationTags}
<meta property="og:type" content="${meta.type === 'article' ? 'article' : 'website'}">
<meta property="og:site_name" content="${esc(site.title)}">
<meta property="og:locale" content="${esc(site.locale)}">
<meta property="og:title" content="${esc(meta.ogTitle || meta.title)}">
<meta property="og:description" content="${esc(meta.description)}">
<meta property="og:url" content="${esc(meta.canonical || absoluteUrl(site, '/'))}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:alt" content="${esc(meta.imageAlt || meta.title)}">
<meta name="twitter:card" content="summary_large_image">
${site.seo.twitterHandle ? `<meta name="twitter:site" content="${esc(site.seo.twitterHandle)}">` : ''}
<meta name="twitter:title" content="${esc(meta.ogTitle || meta.title)}">
<meta name="twitter:description" content="${esc(meta.description)}">
<meta name="twitter:image" content="${esc(image)}">
${articleTags}
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="stylesheet" href="/assets/style.css">
<link rel="alternate" type="application/rss+xml" title="${esc(site.title)} RSS" href="/feed.xml">
${meta.markdownUrl ? `<link rel="alternate" type="text/markdown" title="Markdown 原文" href="${esc(meta.markdownUrl)}">` : ''}
${jsonLdScripts(meta.jsonLd || [])}
</head>
<body>
<a class="skip-link" href="#main">跳到正文</a>
${header}
${main}
${siteFooter(site, year)}
</body>
</html>`;
  return applyBasePath(html, site.basePath);
}

function tagList(tags) {
  if (!tags || !tags.length) return '';
  return `<ul class="tag-list" aria-label="标签">${tags
    .map((tag) => `<li><a href="${esc(encodePath(tagUrl(tag)))}" rel="tag">${esc(tag)}</a></li>`)
    .join('')}</ul>`;
}

function paginationNav({ page, totalPages, baseForPage }) {
  if (totalPages <= 1) return '';
  const prevHref = page > 1 ? baseForPage(page - 1) : null;
  const nextHref = page < totalPages ? baseForPage(page + 1) : null;
  const prev = prevHref
    ? `<a class="pagination__link" href="${esc(encodePath(prevHref))}" rel="prev">较新的文章</a>`
    : '<span class="pagination__link pagination__link--disabled">较新的文章</span>';
  const next = nextHref
    ? `<a class="pagination__link" href="${esc(encodePath(nextHref))}" rel="next">较早的文章</a>`
    : '<span class="pagination__link pagination__link--disabled">较早的文章</span>';
  return `<nav class="pagination" aria-label="分页">${prev}<span class="pagination__status">第 ${page} / ${totalPages} 页</span>${next}</nav>`;
}

function dispatchRow(post, timeZone, { showSummary = true } = {}) {
  return `<li class="dispatch">
  <a class="dispatch__row" href="${esc(encodePath(post.url))}">
    <span class="dispatch__meta">
      <time class="dispatch__date" datetime="${esc(post.date.toISOString())}">${esc(formatDateDot(post.date, timeZone))}</time>
      <span class="dispatch__no">No. ${padIssue(post.issue)}</span>
    </span>
    <span class="dispatch__body">
      <span class="dispatch__title">${esc(post.title)}</span>
      ${showSummary ? `<span class="dispatch__summary">${esc(post.summary)}</span>` : ''}
    </span>
    <span class="dispatch__aside">
      ${post.tags.length ? `<span class="dispatch__tags">${esc(post.tags.join(' · '))}</span>` : ''}
      <span class="dispatch__read">${post.readingMinutes} 分钟</span>
    </span>
  </a>
</li>`;
}

function dispatchList(posts, timeZone, options = {}) {
  return `<ol class="dispatch-list">${posts.map((post) => dispatchRow(post, timeZone, options)).join('')}</ol>`;
}

function featureBlock(post, site, timeZone) {
  return `<section class="feature wrap" aria-labelledby="latest-title">
  <div class="feature__slip">
    <dl class="feature__meta">
      <div><dt>发出</dt><dd><time datetime="${esc(post.date.toISOString())}">${esc(formatDateDot(post.date, timeZone))}</time></dd></div>
      <div><dt>编号</dt><dd>No. ${padIssue(post.issue)}</dd></div>
      <div><dt>用时</dt><dd>${post.readingMinutes} 分钟</dd></div>
    </dl>
    <div class="feature__body">
      <h2 id="latest-title" class="feature__title"><a href="${esc(encodePath(post.url))}">${esc(post.title)}</a></h2>
      <p class="feature__summary">${esc(post.summary)}</p>
      <div class="feature__foot">
        ${tagList(post.tags)}
        <a class="text-link" href="${esc(encodePath(post.url))}">阅读全文</a>
      </div>
    </div>
    <a class="feature__seal" href="${esc(encodePath(post.url))}" aria-hidden="true" tabindex="-1">已发</a>
  </div>
</section>`;
}

export function renderHomePage({ site, page, totalPages, posts, featured, totalPosts, now }) {
  const year = formatYear(now, site.timezone);
  const pagePath = page === 1 ? '/' : `/page/${page}/`;
  const canonical = absoluteUrl(site, pagePath);
  const title = page === 1 ? `${site.title} · ${site.subtitle}` : `最新文章 · 第 ${page} 页 · ${site.title}`;
  const description = page === 1 ? site.description : `${site.title}的全部文章，按发出时间排列，第 ${page} 页。`;
  const pagePosts = featured ? [featured, ...posts] : posts;
  const baseForPage = (target) => (target === 1 ? '/' : `/page/${target}/`);

  const website = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${site.url}/#website`,
    url: `${site.url}/`,
    name: site.title,
    description: site.description,
    inLanguage: site.language,
    publisher: personRef(site),
  };
  const itemList = {
    '@type': 'ItemList',
    numberOfItems: pagePosts.length,
    itemListElement: pagePosts.map((post, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: post.canonical,
      name: post.title,
    })),
  };
  const collection =
    page === 1
      ? {
          '@context': 'https://schema.org',
          '@type': 'Blog',
          '@id': `${site.url}/#blog`,
          name: site.title,
          description: site.description,
          url: `${site.url}/`,
          inLanguage: site.language,
          publisher: personRef(site),
          blogPost: pagePosts.map((post) => ({
            '@type': 'BlogPosting',
            '@id': `${post.canonical}#article`,
            headline: post.title,
            url: post.canonical,
            datePublished: post.date.toISOString(),
            dateModified: post.updatedDate.toISOString(),
          })),
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          '@id': `${canonical}#page`,
          url: canonical,
          name: title,
          description,
          inLanguage: site.language,
          isPartOf: { '@id': `${site.url}/#website` },
          mainEntity: itemList,
        };

  const feature = page === 1 && featured ? featureBlock(featured, site, site.timezone) : '';
  const sectionTitle = page === 1 ? '最新文章' : `最新文章 · 第 ${page} 页`;
  const logCount = posts.length;
  const logSection = posts.length
    ? `<section class="log wrap" aria-labelledby="log-title">
  <header class="section-head">
    <h2 id="log-title" class="section-head__title">${esc(sectionTitle)}</h2>
    <p class="section-head__meta">${logCount} 篇文章 · 按发布时间排列</p>
  </header>
  ${dispatchList(posts, site.timezone)}
  ${paginationNav({ page, totalPages, baseForPage })}
</section>`
    : page === 1 && totalPosts === 0
      ? `<section class="log wrap" aria-label="最新文章">
  <div class="empty-state">
    <p class="empty-state__title">还没有文章。</p>
    <p>把一篇 Markdown 放进 <code>content/posts/</code>，下一次构建就会出现在这里。</p>
  </div>
</section>`
      : '';

  const main = `<main id="main">
  ${feature}
  ${logSection || (totalPages > 1 ? `<section class="log wrap">${paginationNav({ page, totalPages, baseForPage })}</section>` : '')}
</main>`;

  return shell(
    site,
    {
      title,
      description,
      canonical,
      type: 'website',
      image: siteImage(site),
      imageAlt: `${site.title} · ${site.subtitle}`,
      jsonLd: [website, collection],
      header: 'masthead',
      active: 'home',
    },
    main,
    { year },
  );
}

function tocBlock(items) {
  if (items.length < 2) return { rail: '', mobile: '' };
  const links = items
    .map(
      (item) =>
        `<li class="toc__item toc__item--h${item.level}"><a href="#${esc(item.id)}">${esc(item.text)}</a></li>`,
    )
    .join('');
  return {
    rail: `<nav class="toc" aria-label="本文目录">
  <p class="toc__title">目录</p>
  <ol class="toc__list">${links}</ol>
</nav>`,
    mobile: `<details class="toc-mobile">
  <summary>本文目录 <span>${items.length} 节</span></summary>
  <nav aria-label="本文目录">
    <ol class="toc__list">${links}</ol>
  </nav>
</details>`,
  };
}

function keyPointsBlock(post) {
  if (!post.keyPoints || !post.keyPoints.length) return '';
  return `<aside class="keypoints" aria-labelledby="keypoints-title">
  <h2 id="keypoints-title" class="keypoints__title">本文要点</h2>
  <ul>${post.keyPoints.map((point) => `<li>${esc(point)}</li>`).join('')}</ul>
</aside>`;
}

function sourceHost(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function sourcesBlock(post) {
  if (!post.sources || !post.sources.length) return '';
  return `<section class="sources" aria-labelledby="sources-title">
  <h2 id="sources-title" class="sources__title">参考资料</h2>
  <ol class="sources__list">${post.sources
    .map(
      (source) =>
        `<li><a href="${esc(source.url)}" rel="noopener noreferrer">${esc(source.title)}</a><span class="sources__host">${esc(sourceHost(source.url))}</span></li>`,
    )
    .join('')}</ol>
</section>`;
}

function postNav(post) {
  const prev = post.prev
    ? `<a class="post-nav__link post-nav__link--prev" href="${esc(encodePath(post.prev.url))}" rel="prev"><span class="mono-label">上一篇</span><span class="post-nav__title">${esc(post.prev.title)}</span></a>`
    : `<span class="post-nav__link post-nav__link--empty"><span class="mono-label">上一篇</span><span class="post-nav__title">已经是第一篇</span></span>`;
  const next = post.next
    ? `<a class="post-nav__link post-nav__link--next" href="${esc(encodePath(post.next.url))}" rel="next"><span class="mono-label">下一篇</span><span class="post-nav__title">${esc(post.next.title)}</span></a>`
    : `<span class="post-nav__link post-nav__link--empty post-nav__link--next"><span class="mono-label">下一篇</span><span class="post-nav__title">已经是最新一篇</span></span>`;
  return `<nav class="post-nav" aria-label="上下篇">${prev}${next}</nav>`;
}

function relatedBlock(posts, site) {
  if (!posts.length) return '';
  return `<section class="related" aria-labelledby="related-title">
  <header class="section-head">
    <h2 id="related-title" class="section-head__title">相关阅读</h2>
    <p class="section-head__meta">按标签相近程度排列</p>
  </header>
  ${dispatchList(posts, site.timezone, { showSummary: true })}
</section>`;
}

export function renderPostPage({ site, post, related, now }) {
  const year = formatYear(now, site.timezone);
  const canonical = post.canonical;
  const image = post.image || siteImage(site);
  const title = `${post.title} · ${site.title}`;
  const published = post.date.toISOString();
  const modified = post.updatedDate.toISOString();

  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${canonical}#article`,
    headline: post.title,
    description: post.summary,
    datePublished: published,
    dateModified: modified,
    inLanguage: site.language,
    author: personRef(site),
    publisher: personRef(site),
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
    url: canonical,
    image: [image],
    wordCount: post.wordCount,
    timeRequired: isoDuration(post.readingMinutes),
    keywords: post.tags.join(', '),
    articleSection: post.tags[0] || '',
    isPartOf: { '@type': 'Blog', '@id': `${site.url}/#blog`, name: site.title },
  };
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '首页', item: `${site.url}/` },
      { '@type': 'ListItem', position: 2, name: post.title, item: canonical },
    ],
  };

  const toc = tocBlock(post.toc);
  const hasToc = Boolean(toc.rail);
  const firstTag = post.tags[0];
  const main = `<main id="main" class="wrap">
  <div class="post">
    <article class="post__article" aria-labelledby="post-title">
      <header class="post__header">
        <h1 id="post-title" class="post__title">${esc(post.title)}</h1>
        <p class="post__summary">${esc(post.summary)}</p>
        <dl class="slip">
          <div class="slip__cell"><dt>发出</dt><dd><time datetime="${esc(published)}">${esc(formatDateDot(post.date, site.timezone))}</time></dd></div>
          <div class="slip__cell"><dt>编号</dt><dd>No. ${padIssue(post.issue)}</dd></div>
          <div class="slip__cell"><dt>用时</dt><dd>${post.readingMinutes} 分钟</dd></div>
          <div class="slip__cell"><dt>频道</dt><dd>${firstTag ? `<a href="${esc(encodePath(tagUrl(firstTag)))}" rel="tag">${esc(firstTag)}</a>` : '—'}</dd></div>
        </dl>
        <p class="post__byline"><span>文 / ${esc(site.author.name)}</span>${post.updatedText ? `<span>更新于 <time datetime="${esc(modified)}">${esc(formatDateDot(post.updatedDate, site.timezone))}</time></span>` : ''}</p>
      </header>
      <div class="post__layout${hasToc ? '' : ' post__layout--plain'}">
        ${hasToc ? `<aside class="post__rail">${toc.rail}</aside>` : ''}
        <div class="post__content">
          ${toc.mobile}
          ${keyPointsBlock(post)}
          <div class="prose">
${post.html}
          </div>
          ${sourcesBlock(post)}
          <footer class="post__foot">
            <div class="post__tags"><span class="mono-label">标签</span>${tagList(post.tags)}</div>
            <p class="endmark" aria-label="全文完">完</p>
          </footer>
        </div>
      </div>
    </article>
    ${postNav(post)}
    ${relatedBlock(related, site)}
  </div>
</main>`;

  return shell(
    site,
    {
      title,
      description: post.summary,
      canonical,
      type: 'article',
      image,
      imageAlt: post.title,
      published,
      modified,
      tags: post.tags,
      author: site.author.name,
      jsonLd: [articleLd, breadcrumbLd],
      header: 'compact',
      active: 'home',
      progress: true,
      markdownUrl: post.markdownUrl,
      ogTitle: post.title,
    },
    main,
    { year },
  );
}

export function renderArchivePage({ site, posts, now }) {
  const year = formatYear(now, site.timezone);
  const canonical = absoluteUrl(site, '/archive/');
  const description = `${site.title}的全部文章归档：共 ${posts.length} 篇文章，按年份排列。`;
  const groups = new Map();
  for (const post of posts) {
    const y = formatYear(post.date, site.timezone);
    if (!groups.has(y)) groups.set(y, []);
    groups.get(y).push(post);
  }
  const years = [...groups.keys()].sort((a, b) => b.localeCompare(a));
  const body = years
    .map(
      (y) => `<section class="archive-year" aria-labelledby="year-${esc(y)}">
  <h2 class="archive-year__title" id="year-${esc(y)}">${esc(y)} <span>${groups.get(y).length} 封</span></h2>
  ${dispatchList(groups.get(y), site.timezone)}
</section>`,
    )
    .join('');
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${canonical}#page`,
    url: canonical,
    name: `归档 · ${site.title}`,
    description,
    inLanguage: site.language,
    isPartOf: { '@id': `${site.url}/#website` },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: posts.length,
      itemListElement: posts.map((post, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: post.canonical,
        name: post.title,
      })),
    },
  };
  const main = `<main id="main" class="wrap">
  <header class="page-head">
    <h1>归档</h1>
    <p class="page-head__lead">共 ${posts.length} 篇文章，按年份排列。</p>
  </header>
  ${body || '<p class="empty-state">还没有文章。</p>'}
</main>`;
  return shell(
    site,
    {
      title: `归档 · ${site.title}`,
      description,
      canonical,
      type: 'website',
      image: siteImage(site),
      imageAlt: `归档 · ${site.title}`,
      jsonLd: [ld],
      header: 'compact',
      active: 'archive',
    },
    main,
    { year },
  );
}

export function renderTagsIndexPage({ site, tags, now }) {
  const year = formatYear(now, site.timezone);
  const canonical = absoluteUrl(site, '/tags/');
  const description = `${site.title}的全部标签索引，共 ${tags.length} 个标签。`;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${canonical}#page`,
    url: canonical,
    name: `标签 · ${site.title}`,
    description,
    inLanguage: site.language,
    isPartOf: { '@id': `${site.url}/#website` },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: tags.length,
      itemListElement: tags.map((tag, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: absoluteUrl(site, tag.url),
        name: tag.name,
      })),
    },
  };
  const tagItems = tags
    .map(
      (tag) => `<li class="tag-index__item"><a href="${esc(encodePath(tag.url))}"><span class="tag-index__name">${esc(tag.name)}</span><span class="tag-index__leader" aria-hidden="true"></span><span class="tag-index__count">${tag.posts.length}</span></a></li>`,
    )
    .join('');
  const main = `<main id="main" class="wrap">
  <header class="page-head">
    <h1>标签</h1>
    <p class="page-head__lead">${tags.length} 个标签，按文章数量排列。</p>
  </header>
  ${tags.length ? `<ul class="tag-index">${tagItems}</ul>` : '<p class="empty-state">还没有标签。</p>'}
</main>`;
  return shell(
    site,
    {
      title: `标签 · ${site.title}`,
      description,
      canonical,
      type: 'website',
      image: siteImage(site),
      imageAlt: `标签 · ${site.title}`,
      jsonLd: [ld],
      header: 'compact',
      active: 'tags',
    },
    main,
    { year },
  );
}

export function renderTagPage({ site, tag, now }) {
  const year = formatYear(now, site.timezone);
  const canonical = absoluteUrl(site, tag.url);
  const description = `${site.title}中标签为「${tag.name}」的文章，共 ${tag.posts.length} 篇。`;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${canonical}#page`,
    url: canonical,
    name: `标签：${tag.name} · ${site.title}`,
    description,
    inLanguage: site.language,
    isPartOf: { '@id': `${site.url}/#website` },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: tag.posts.length,
      itemListElement: tag.posts.map((post, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: post.canonical,
        name: post.title,
      })),
    },
  };
  const main = `<main id="main" class="wrap">
  <header class="page-head">
    <p class="page-head__back"><a href="/tags/">全部标签</a></p>
    <h1>标签：${esc(tag.name)}</h1>
    <p class="page-head__lead">${tag.posts.length} 篇文章 · 按发布时间排列</p>
  </header>
  ${dispatchList(tag.posts, site.timezone)}
</main>`;
  return shell(
    site,
    {
      title: `标签：${tag.name} · ${site.title}`,
      description,
      canonical,
      type: 'website',
      image: siteImage(site),
      imageAlt: `标签：${tag.name}`,
      jsonLd: [ld],
      header: 'compact',
      active: 'tags',
    },
    main,
    { year },
  );
}

export function renderPage({ site, page, now }) {
  const year = formatYear(now, site.timezone);
  const canonical = page.canonical;
  const description = page.summary || site.description;
  const active = navKey(page.url) || page.url;
  const ld =
    page.slug === 'about'
      ? {
          '@context': 'https://schema.org',
          '@type': 'ProfilePage',
          '@id': `${canonical}#page`,
          url: canonical,
          name: page.title,
          description,
          inLanguage: site.language,
          isPartOf: { '@id': `${site.url}/#website` },
          mainEntity: {
            '@type': 'Person',
            '@id': `${canonical}#author`,
            name: site.author.name,
            description: site.author.bio || page.summary || '',
            url: site.author.url || canonical,
          },
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          '@id': `${canonical}#page`,
          url: canonical,
          name: page.title,
          description,
          inLanguage: site.language,
          isPartOf: { '@id': `${site.url}/#website` },
        };
  const main = `<main id="main" class="wrap">
  <article class="page-doc" aria-labelledby="page-title">
    <header class="page-doc__header">
      <h1 id="page-title">${esc(page.title)}</h1>
      ${page.summary ? `<p class="page-doc__lead">${esc(page.summary)}</p>` : ''}
      ${page.updatedText ? `<p class="page-doc__meta">更新于 <time datetime="${esc(page.updatedDate.toISOString())}">${esc(formatDateDot(page.updatedDate, site.timezone))}</time></p>` : ''}
    </header>
    <div class="prose">
${page.html}
    </div>
  </article>
</main>`;
  return shell(
    site,
    {
      title: `${page.title} · ${site.title}`,
      description,
      canonical,
      type: 'website',
      image: siteImage(site),
      imageAlt: `${page.title} · ${site.title}`,
      jsonLd: [ld],
      header: 'compact',
      active,
    },
    main,
    { year },
  );
}

export function render404Page({ site, now }) {
  const year = formatYear(now, site.timezone);
  const main = `<main id="main" class="wrap">
  <section class="notfound" aria-labelledby="notfound-title">
    <p class="notfound__code" aria-hidden="true">404</p>
    <h1 id="notfound-title">页面不存在。</h1>
    <p class="notfound__lead">这封电文没有发出——地址可能写错了，或者这篇文章已经下线。</p>
    <p class="notfound__links"><a class="text-link" href="/">回到首页</a><a class="text-link" href="/archive/">翻翻归档</a><a class="text-link" href="/tags/">按标签查找</a></p>
  </section>
</main>`;
  return shell(
    site,
    {
      title: `页面不存在 · ${site.title}`,
      description: '页面不存在。',
      canonical: null,
      noindex: true,
      type: 'website',
      image: siteImage(site),
      imageAlt: site.title,
      header: 'compact',
      active: null,
    },
    main,
    { year },
  );
}

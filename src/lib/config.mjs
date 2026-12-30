import fs from 'node:fs';
import path from 'node:path';

const DEFAULTS = {
  title: '未命名博客',
  latinTitle: 'BLOG',
  subtitle: '个人技术博客',
  mastheadMotto: '',
  tagline: '',
  description: '',
  url: '',
  language: 'zh-CN',
  locale: 'zh_CN',
  timezone: 'Asia/Shanghai',
  author: { name: '', bio: '', email: '', url: '' },
  nav: [
    { label: '文章', href: '/' },
    { label: '归档', href: '/archive/' },
    { label: '标签', href: '/tags/' },
    { label: '关于', href: '/about/' },
  ],
  postsPerPage: 10,
  geo: { allowAiCrawlers: true },
  seo: {
    ogImage: '/assets/og-default.png',
    twitterHandle: '',
    verification: { google: '', bing: '', baidu: '' },
  },
};

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function mergeDefaults(raw) {
  return {
    ...DEFAULTS,
    ...raw,
    author: { ...DEFAULTS.author, ...(isObject(raw.author) ? raw.author : {}) },
    geo: { ...DEFAULTS.geo, ...(isObject(raw.geo) ? raw.geo : {}) },
    seo: {
      ...DEFAULTS.seo,
      ...(isObject(raw.seo) ? raw.seo : {}),
      verification: {
        ...DEFAULTS.seo.verification,
        ...(isObject(raw.seo?.verification) ? raw.seo.verification : {}),
      },
    },
    nav: Array.isArray(raw.nav) && raw.nav.length ? raw.nav : DEFAULTS.nav,
  };
}

export function loadSiteConfig(rootDir) {
  const file = path.join(rootDir, 'site.config.json');
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`无法读取 ${file}: ${error.message}`);
  }
  if (!isObject(raw)) throw new Error('site.config.json 必须是一个 JSON 对象');
  const site = mergeDefaults(raw);

  if (!site.title || typeof site.title !== 'string') throw new Error('site.config.json 缺少 title');
  if (!site.description || typeof site.description !== 'string') {
    throw new Error('site.config.json 缺少 description');
  }
  let parsedUrl;
  try {
    parsedUrl = new URL(site.url);
  } catch {
    throw new Error('site.config.json 的 url 必须是完整的 http(s) 地址，例如 https://blog.example.com');
  }
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new Error('site.config.json 的 url 必须是 http(s) 地址');
  }
  site.origin = parsedUrl.origin;
  let basePath = parsedUrl.pathname.replace(/\/+$/, '');
  if (basePath === '/') basePath = '';
  site.basePath = basePath;
  site.url = `${site.origin}${site.basePath}`;
  site.language = String(site.language || 'zh-CN');
  site.locale = String(site.locale || 'zh_CN');
  site.timezone = String(site.timezone || 'Asia/Shanghai');
  site.postsPerPage = Number.isInteger(site.postsPerPage) && site.postsPerPage > 0 && site.postsPerPage <= 50
    ? site.postsPerPage
    : 10;
  for (const item of site.nav) {
    if (!item || typeof item.label !== 'string' || typeof item.href !== 'string') {
      throw new Error('site.config.json 的 nav 每一项都需要 label 和 href');
    }
  }
  site.isPlaceholderUrl = /(^|\.)example\.(com|org|net)$/i.test(parsedUrl.hostname) || /your-domain/i.test(site.url);
  return site;
}

/** Prefix a site-root path with the configured base path (e.g. /datazone). */
export function withBase(site, pathname = '/') {
  const base = site.basePath || '';
  const path = pathname.startsWith('/') ? pathname : `/${pathname}`;
  if (base && (path === base || path.startsWith(`${base}/`))) return path;
  return `${base}${path}`;
}

export function absoluteUrl(site, pathname = '/') {
  return new URL(withBase(site, pathname), `${site.origin}/`).href;
}

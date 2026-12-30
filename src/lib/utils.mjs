import { withBase } from './config.mjs';

const HTML_ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

export function escapeXml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

export function encodePath(pathname) {
  return encodeURI(pathname).replace(/#/g, '%23').replace(/\?/g, '%3F');
}

/** Heading ids keep CJK characters so anchors stay readable in the address bar. */
export function headingSlug(text) {
  return (
    String(text)
      .normalize('NFKC')
      .trim()
      .toLowerCase()
      .replace(/[\s_]+/g, '-')
      .replace(/[^\p{L}\p{N}-]/gu, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'section'
  );
}

export function tagSlug(name) {
  return headingSlug(name) || 'tag';
}

export function uniqueSlug(base, seen) {
  const count = seen.get(base) || 0;
  seen.set(base, count + 1);
  return count === 0 ? base : `${base}-${count + 1}`;
}

export function countReadable(text) {
  const source = String(text || '');
  const cjkMatches = source.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/g) || [];
  const latinMatches = source
    .replace(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/g, ' ')
    .match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || [];
  return { cjk: cjkMatches.length, latin: latinMatches.length };
}

export function readingMinutes(text) {
  const { cjk, latin } = countReadable(text);
  return Math.max(1, Math.round(cjk / 350 + latin / 220));
}

export function formatMonth(date) {
  try {
    return new Intl.DateTimeFormat('zh-CN', { month: 'long', timeZone: 'UTC' }).format(date);
  } catch {
    return String(date.getUTCMonth() + 1);
  }
}

export function zonedParts(date, timeZone) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') parts[part.type] = part.value;
  }
  return parts;
}

export function formatDateDot(date, timeZone) {
  const p = zonedParts(date, timeZone);
  return `${p.year}.${p.month}.${p.day}`;
}

export function formatDateTimeDot(date, timeZone) {
  const p = zonedParts(date, timeZone);
  return `${p.year}.${p.month}.${p.day} ${p.hour}:${p.minute}`;
}

export function formatDateISO(date, timeZone) {
  const p = zonedParts(date, timeZone);
  return `${p.year}-${p.month}-${p.day}`;
}

export function formatYear(date, timeZone) {
  return zonedParts(date, timeZone).year;
}

export function isoDuration(minutes) {
  return `PT${Math.max(1, minutes)}M`;
}

/** Rewrite relative href/src inside article HTML so feeds and other syndicated copies still resolve. */
export function absolutizeHtml(html, pageUrl) {
  return String(html).replace(/\b(href|src)="([^"]*)"/g, (match, attr, raw) => {
    const decoded = raw.replace(/&amp;/g, '&');
    if (!decoded || decoded.startsWith('#') || /^(https?:|mailto:|tel:|data:)/i.test(decoded)) return match;
    try {
      const absolute = new URL(decoded, pageUrl).href;
      return `${attr}="${escapeHtml(absolute)}"`;
    } catch {
      return match;
    }
  });
}

export function resolvePostAsset(site, post, value, fallback = '/assets/og-default.png') {
  const raw = value || fallback;
  try {
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.startsWith('//')) return new URL(raw, `${site.origin}/`).href;
    if (raw.startsWith('/')) return new URL(withBase(site, raw), `${site.origin}/`).href;
    const page = new URL(withBase(site, `/posts/${post.slug}/`), `${site.origin}/`);
    return new URL(raw, page).href;
  } catch {
    return new URL(withBase(site, fallback), `${site.origin}/`).href;
  }
}

/**
 * Prefix root-relative href/src attributes for deployments under a base path.
 * Idempotent, so it is safe on already-prefixed Markdown HTML and full pages.
 */
export function applyBasePath(html, basePath = '') {
  if (!basePath) return html;
  return String(html).replace(/\b(href|src)="(\/(?!\/)[^"]*)"/g, (match, attr, value) => {
    if (value === basePath || value.startsWith(`${basePath}/`)) return match;
    return `${attr}="${basePath}${value}"`;
  });
}

/** Prefix root-relative Markdown links and images for llms-full.txt / index.md mirrors. */
export function applyBasePathToMarkdown(markdown, basePath = '') {
  if (!basePath) return markdown;
  return String(markdown).replace(/(\]\(\s*)(\/(?!\/)[^)\s]*)/g, (match, prefix, value) => {
    if (value === basePath || value.startsWith(`${basePath}/`)) return match;
    return `${prefix}${basePath}${value}`;
  });
}

export function jsonLdString(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

export function stripTags(html) {
  return String(html).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

export function humanFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

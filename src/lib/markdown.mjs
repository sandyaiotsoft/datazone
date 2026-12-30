import MarkdownIt from 'markdown-it';
import hljs from 'highlight.js/lib/common';
import { headingSlug, uniqueSlug } from './utils.mjs';

function inlineText(children = []) {
  let text = '';
  for (const child of children) {
    if (child.type === 'text' || child.type === 'code_inline') text += child.content;
    else if (child.type === 'softbreak' || child.type === 'hardbreak') text += ' ';
    else if (child.type === 'image') text += inlineText(child.children);
    else if (child.children) text += inlineText(child.children);
  }
  return text.replace(/\s+/g, ' ').trim();
}

function buildRenderer() {
  const md = new MarkdownIt({
    html: false,
    linkify: true,
    breaks: false,
    typographer: false,
    xhtmlOut: false,
  });

  md.renderer.rules.fence = (tokens, idx) => {
    const token = tokens[idx];
    const info = token.info ? md.utils.unescapeAll(token.info).trim() : '';
    const lang = info.split(/\s+/)[0] || '';
    const escape = md.utils.escapeHtml;
    let highlighted;
    let label = '';
    if (lang && hljs.getLanguage(lang)) {
      try {
        highlighted = hljs.highlight(token.content, { language: lang, ignoreIllegals: true }).value;
        label = `<figcaption class="code-lang">${escape(lang)}</figcaption>`;
      } catch {
        highlighted = escape(token.content);
      }
    } else {
      highlighted = escape(token.content);
    }
    const className = lang && hljs.getLanguage(lang) ? `hljs language-${escape(lang)}` : 'hljs';
    return `<figure class="code-block">${label}<pre tabindex="0"><code class="${className}">${highlighted}</code></pre></figure>\n`;
  };

  md.renderer.rules.table_open = () =>
    '<div class="table-wrap" role="region" aria-label="表格" tabindex="0"><table>\n';
  md.renderer.rules.table_close = () => '</table></div>\n';

  return md;
}

const md = buildRenderer();

/**
 * Render trusted Markdown to HTML. Raw HTML is disabled, unsafe link schemes are
 * rejected by markdown-it's validateLink, headings receive stable ids, and a TOC
 * is collected from h2/h3 headings.
 */
export function renderMarkdown(source) {
  const env = {};
  const tokens = md.parse(String(source || ''), env);
  const toc = [];
  const seen = new Map();

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token.type === 'heading_open' && /^h[2-4]$/.test(token.tag)) {
      const inline = tokens[index + 1];
      const text = inlineText(inline?.children || []);
      const id = uniqueSlug(headingSlug(text), seen);
      token.attrSet('id', id);
      if (token.tag === 'h2' || token.tag === 'h3') {
        toc.push({ level: Number(token.tag.slice(1)), id, text });
      }
    }
    if (Array.isArray(token.attrs)) {
      const align = token.attrs.find(([name, value]) => name === 'style' && /^text-align:(left|center|right)$/.test(value));
      if (align) {
        token.attrs = token.attrs.filter(([name]) => name !== 'style');
        token.attrJoin('class', `align-${align[1].split(':')[1]}`);
      }
    }
  }

  let html = md.renderer.render(tokens, md.options, env);
  html = html.replace(/<h([234])(\s[^>]*)?>([\s\S]*?)<\/h\1>/g, (match, level, attrs, inner) => {
    const idMatch = /id="([^"]+)"/.exec(attrs || '');
    if (!idMatch) return match;
    const id = idMatch[1];
    return `<h${level}${attrs}>${inner}<a class="heading-anchor" href="#${id}" aria-label="本节链接">#</a></h${level}>`;
  });
  html = html.replace(/<img /g, '<img loading="lazy" decoding="async" ');
  return { html, toc };
}

import YAML from 'yaml';

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

export class ValidationError extends Error {
  constructor(errors) {
    const list = Array.isArray(errors) ? errors : [{ field: 'frontmatter', message: String(errors) }];
    super(list.map((item) => `${item.field}: ${item.message}`).join('; '));
    this.name = 'ValidationError';
    this.errors = list;
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Split a Markdown document into YAML frontmatter data and a body.
 * Line endings are normalised to LF so Windows and Linux produce identical output.
 */
export function parseMarkdownFile(source) {
  if (typeof source !== 'string') {
    throw new ValidationError([{ field: 'file', message: '文件内容必须是文本' }]);
  }
  const normalised = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const match = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(normalised);
  if (!match) {
    throw new ValidationError([{ field: 'frontmatter', message: '缺少以 --- 包裹的 frontmatter' }]);
  }
  let data;
  try {
    data = YAML.parse(match[1]);
  } catch (error) {
    const firstLine = String(error.message || error).split('\n')[0];
    throw new ValidationError([{ field: 'frontmatter', message: `YAML 解析失败：${firstLine}` }]);
  }
  if (data == null) data = {};
  if (!isPlainObject(data)) {
    throw new ValidationError([{ field: 'frontmatter', message: 'frontmatter 必须是一个映射' }]);
  }
  const body = normalised.slice(match[0].length).replace(/^\n+/, '');
  return { data, body };
}

function checkDate(value, field, errors, required) {
  if (value == null || value === '') {
    if (required) errors.push({ field, message: '必填，格式为 YYYY-MM-DD 或带时区的 ISO 8601 时间' });
    return undefined;
  }
  if (typeof value !== 'string') {
    errors.push({ field, message: '必须是日期字符串' });
    return undefined;
  }
  const text = value.trim();
  if (!DATE_ONLY_RE.test(text) && !DATE_TIME_RE.test(text)) {
    errors.push({ field, message: '格式必须是 YYYY-MM-DD 或带时区的 ISO 8601 时间，例如 2026-12-30T16:00:00+08:00' });
    return undefined;
  }
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) {
    errors.push({ field, message: '不是有效的日期' });
    return undefined;
  }
  // Reject dates such as 2026-02-31 that JavaScript silently rolls forward.
  if (DATE_ONLY_RE.test(text)) {
    const [y, m, d] = text.split('-').map(Number);
    const check = new Date(Date.UTC(y, m - 1, d));
    if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) {
      errors.push({ field, message: '不是有效的日期' });
      return undefined;
    }
  }
  return text;
}

function readText(data, field, errors, { required = false, max = 500 } = {}) {
  const value = data[field];
  if (value == null || value === '') {
    if (required) errors.push({ field, message: '必填' });
    return undefined;
  }
  if (typeof value !== 'string') {
    errors.push({ field, message: '必须是字符串' });
    return undefined;
  }
  const text = value.trim();
  if (required && !text) errors.push({ field, message: '必填' });
  if (text && text.length > max) errors.push({ field, message: `不能超过 ${max} 个字符` });
  return text || undefined;
}

function readStringList(data, field, errors, { maxItems = 12, maxLength = 120 } = {}) {
  const value = data[field];
  if (value == null) return [];
  if (!Array.isArray(value)) {
    errors.push({ field, message: '必须是字符串数组' });
    return [];
  }
  if (value.length > maxItems) errors.push({ field, message: `最多 ${maxItems} 项` });
  const result = [];
  for (const item of value) {
    if (typeof item !== 'string' || !item.trim()) {
      errors.push({ field, message: '每一项都必须是非空字符串' });
      continue;
    }
    if (item.trim().length > maxLength) {
      errors.push({ field, message: `每一项不能超过 ${maxLength} 个字符` });
      continue;
    }
    result.push(item.trim());
  }
  return [...new Set(result)];
}

function safeCover(value) {
  if (typeof value !== 'string') return false;
  const text = value.trim();
  if (!text) return false;
  if (/^https?:\/\//i.test(text)) return true;
  if (text.startsWith('//')) return false;
  // Root-relative or post-relative paths only; any other scheme is rejected.
  return !/^[a-z][a-z0-9+.-]*:/i.test(text);
}

/** Validate the public post schema. Returns normalised data or throws ValidationError. */
export function validatePost(data) {
  const errors = [];
  if (!isPlainObject(data)) {
    throw new ValidationError([{ field: 'frontmatter', message: '必须是映射' }]);
  }

  const title = readText(data, 'title', errors, { required: true, max: 200 });
  const summary = readText(data, 'summary', errors, { required: true, max: 500 });
  const date = checkDate(data.date, 'date', errors, true);
  const updated = checkDate(data.updated, 'updated', errors, false);
  const tags = readStringList(data, 'tags', errors, { maxItems: 12, maxLength: 40 });
  const keyPoints = readStringList(data, 'keyPoints', errors, { maxItems: 8, maxLength: 240 });
  const cover = readText(data, 'cover', errors, { max: 500 });

  let draft = false;
  if (data.draft != null) {
    if (typeof data.draft !== 'boolean') errors.push({ field: 'draft', message: '必须是 true 或 false' });
    else draft = data.draft;
  }

  const sources = [];
  if (data.sources != null) {
    if (!Array.isArray(data.sources)) {
      errors.push({ field: 'sources', message: '必须是 { title, url } 数组' });
    } else {
      if (data.sources.length > 30) errors.push({ field: 'sources', message: '最多 30 项' });
      for (const [index, item] of data.sources.entries()) {
        if (!isPlainObject(item)) {
          errors.push({ field: `sources[${index}]`, message: '必须是 { title, url } 对象' });
          continue;
        }
        const sourceTitle = typeof item.title === 'string' ? item.title.trim() : '';
        const sourceUrl = typeof item.url === 'string' ? item.url.trim() : '';
        if (!sourceTitle) errors.push({ field: `sources[${index}].title`, message: '必填' });
        let validUrl = false;
        try {
          const parsed = new URL(sourceUrl);
          validUrl = parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
          validUrl = false;
        }
        if (!validUrl) errors.push({ field: `sources[${index}].url`, message: '必须是 http(s) 链接' });
        if (sourceTitle && validUrl) sources.push({ title: sourceTitle, url: sourceUrl });
      }
    }
  }

  if (cover && !safeCover(cover)) {
    errors.push({ field: 'cover', message: '只能使用 http(s) 地址或以 /、./、../ 开头的相对路径' });
  }
  if (date && updated && new Date(updated).getTime() < new Date(date).getTime()) {
    errors.push({ field: 'updated', message: '不能早于 date' });
  }

  if (errors.length) throw new ValidationError(errors);

  const result = {
    title,
    date,
    summary,
    tags,
    keyPoints,
    sources,
    draft,
  };
  if (updated) result.updated = updated;
  if (cover) result.cover = cover.trim();
  return result;
}

/** Validate a standalone page (about, colophon…). Summary is optional. */
export function validatePage(data) {
  const errors = [];
  if (!isPlainObject(data)) throw new ValidationError([{ field: 'frontmatter', message: '必须是映射' }]);
  const title = readText(data, 'title', errors, { required: true, max: 200 });
  const summary = readText(data, 'summary', errors, { max: 500 });
  const updated = checkDate(data.updated, 'updated', errors, false);
  if (errors.length) throw new ValidationError(errors);
  const result = { title };
  if (summary) result.summary = summary;
  if (updated) result.updated = updated;
  return result;
}

/** Canonical YAML serialisation so API and hand-written files agree byte for byte. */
export function serializeMarkdown(data, body, { type = 'post' } = {}) {
  const normalised = type === 'post' ? validatePost(data) : validatePage(data);
  const meta = {};
  meta.title = normalised.title;
  if (normalised.date) meta.date = normalised.date;
  if (normalised.updated) meta.updated = normalised.updated;
  if (normalised.summary) meta.summary = normalised.summary;
  if (normalised.tags && normalised.tags.length) meta.tags = normalised.tags;
  if (normalised.keyPoints && normalised.keyPoints.length) meta.keyPoints = normalised.keyPoints;
  if (normalised.sources && normalised.sources.length) meta.sources = normalised.sources;
  if (normalised.cover) meta.cover = normalised.cover;
  if (normalised.draft) meta.draft = true;
  const yaml = YAML.stringify(meta, { lineWidth: 0 }).trimEnd();
  const text = String(body ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/^\n+/, '')
    .trimEnd();
  return `---\n${yaml}\n---\n\n${text}\n`;
}

export function formatValidationError(error) {
  if (error instanceof ValidationError) {
    return error.errors.map((item) => `${item.field}: ${item.message}`).join('；');
  }
  return error instanceof Error ? error.message : String(error);
}

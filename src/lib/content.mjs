import fs from 'node:fs';
import path from 'node:path';
import {
  SLUG_RE,
  formatValidationError,
  parseMarkdownFile,
  validatePage,
  validatePost,
} from '../../shared/frontmatter.mjs';

function listMarkdown(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs
    .readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md') && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();
}

export function loadContent(rootDir) {
  const errors = [];
  const posts = [];
  const pages = [];

  const postsDir = path.join(rootDir, 'content', 'posts');
  for (const fileName of listMarkdown(postsDir)) {
    const slug = fileName.slice(0, -3);
    const relative = `content/posts/${fileName}`;
    if (!SLUG_RE.test(slug) || slug.length > 80) {
      errors.push(`${relative}: 文件名必须是小写字母、数字和连字符组成的 slug（最长 80 字符）`);
      continue;
    }
    try {
      const source = fs.readFileSync(path.join(postsDir, fileName), 'utf8');
      const { data, body } = parseMarkdownFile(source);
      const meta = validatePost(data);
      if (!body.trim()) {
        errors.push(`${relative}: 正文不能为空`);
        continue;
      }
      posts.push({
        slug,
        ...meta,
        body,
        sourcePath: relative,
        date: new Date(meta.date),
        dateText: meta.date,
        updatedDate: new Date(meta.updated || meta.date),
        updatedText: meta.updated || null,
      });
    } catch (error) {
      errors.push(`${relative}: ${formatValidationError(error)}`);
    }
  }

  const pagesDir = path.join(rootDir, 'content', 'pages');
  for (const fileName of listMarkdown(pagesDir)) {
    const slug = fileName.slice(0, -3);
    const relative = `content/pages/${fileName}`;
    if (!SLUG_RE.test(slug) || slug.length > 80) {
      errors.push(`${relative}: 文件名必须是小写字母、数字和连字符组成的 slug（最长 80 字符）`);
      continue;
    }
    try {
      const source = fs.readFileSync(path.join(pagesDir, fileName), 'utf8');
      const { data, body } = parseMarkdownFile(source);
      const meta = validatePage(data);
      pages.push({
        slug,
        ...meta,
        body,
        sourcePath: relative,
        updatedDate: meta.updated ? new Date(meta.updated) : null,
        updatedText: meta.updated || null,
      });
    } catch (error) {
      errors.push(`${relative}: ${formatValidationError(error)}`);
    }
  }

  if (errors.length) {
    throw new Error(`内容校验失败：\n${errors.map((item) => `  - ${item}`).join('\n')}`);
  }
  return { posts, pages };
}

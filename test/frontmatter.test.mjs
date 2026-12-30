import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ValidationError,
  formatValidationError,
  parseMarkdownFile,
  serializeMarkdown,
  validatePage,
  validatePost,
} from '../shared/frontmatter.mjs';
import { postData } from './helpers.mjs';

test('parseMarkdownFile splits frontmatter, normalises CRLF and strips a BOM', () => {
  const source = '\uFEFF---\r\ntitle: 测试\r\ndate: 2026-01-02T09:00:00+08:00\r\nsummary: 摘要\r\n---\r\n\r\n## 标题\r\n\r\n正文\r\n';
  const { data, body } = parseMarkdownFile(source);
  assert.equal(data.title, '测试');
  assert.equal(body, '## 标题\n\n正文\n');
  assert.ok(!body.includes('\r'));
});

test('parseMarkdownFile rejects missing and malformed frontmatter', () => {
  assert.throws(() => parseMarkdownFile('# 没有 frontmatter'), ValidationError);
  assert.throws(() => parseMarkdownFile('---\ntitle: [unclosed\n---\nbody'), ValidationError);
  assert.throws(() => parseMarkdownFile('---\n- a\n- b\n---\nbody'), ValidationError);
});

test('validatePost trims values, deduplicates tags and defaults draft to false', () => {
  const meta = validatePost(
    postData({
      title: '  标题  ',
      summary: '  摘要  ',
      tags: [' 工程 ', '工程', '写作'],
      keyPoints: [' 要点 ', '要点'],
      draft: undefined,
    }),
  );
  assert.equal(meta.title, '标题');
  assert.equal(meta.summary, '摘要');
  assert.deepEqual(meta.tags, ['工程', '写作']);
  assert.deepEqual(meta.keyPoints, ['要点']);
  assert.equal(meta.draft, false);
  assert.equal(meta.updated, undefined);
});

test('validatePost reports required fields and bad date shapes', () => {
  assert.throws(
    () => validatePost({}),
    (error) => {
      assert.ok(error instanceof ValidationError);
      const fields = error.errors.map((item) => item.field);
      assert.ok(fields.includes('title'));
      assert.ok(fields.includes('summary'));
      assert.ok(fields.includes('date'));
      return true;
    },
  );
  assert.throws(() => validatePost(postData({ date: '2026-02-31' })), ValidationError);
  assert.throws(() => validatePost(postData({ date: '2026-12-30 09:00' })), ValidationError);
  assert.doesNotThrow(() => validatePost(postData({ date: '2026-12-30T09:00:00.000Z' })), 'valid ISO timestamps must not throw');
});

test('validatePost validates updated, sources, cover and draft', () => {
  assert.throws(() => validatePost(postData({ updated: '2026-01-01T00:00:00+08:00' })), /updated/);
  assert.throws(() => validatePost(postData({ sources: [{ title: 'x', url: 'javascript:alert(1)' }] })), ValidationError);
  assert.throws(() => validatePost(postData({ sources: [{ title: '', url: 'https://example.com' }] })), ValidationError);
  assert.throws(() => validatePost(postData({ cover: 'javascript:alert(1)' })), /cover/);
  assert.throws(() => validatePost(postData({ cover: '//cdn.example.com/a.png' })), /cover/);
  assert.throws(() => validatePost(postData({ draft: 'yes' })), /draft/);

  const meta = validatePost(
    postData({
      updated: '2026-01-05T09:00:00+08:00',
      sources: [{ title: '规范', url: 'https://example.com/spec' }],
      cover: './cover.png',
      draft: true,
    }),
  );
  assert.equal(meta.updated, '2026-01-05T09:00:00+08:00');
  assert.deepEqual(meta.sources, [{ title: '规范', url: 'https://example.com/spec' }]);
  assert.equal(meta.cover, './cover.png');
  assert.equal(meta.draft, true);
});

test('validatePage requires only a title and allows an updated date', () => {
  assert.deepEqual(validatePage({ title: '关于' }), { title: '关于' });
  assert.throws(() => validatePage({}), ValidationError);
  assert.throws(() => validatePage({ title: '关于', updated: 'nope' }), ValidationError);
});

test('serializeMarkdown produces canonical frontmatter and body with LF endings', () => {
  const meta = validatePost(
    postData({
      updated: '2026-01-05T09:00:00+08:00',
      cover: './cover.png',
      draft: true,
      sources: [{ title: '来源', url: 'https://example.com' }],
      summary: '包含: 冒号与 # 号',
    }),
  );
  const output = serializeMarkdown(meta, '\r\n\r\n## 标题\r\n\r\n正文\r\n\r\n', { type: 'post' });
  assert.ok(output.startsWith('---\n'));
  assert.ok(!output.includes('\r'));
  assert.match(output, /\ndate: 2026-01-02T09:00:00\+08:00\n/);
  assert.match(output, /\nupdated: 2026-01-05T09:00:00\+08:00\n/);
  assert.match(output, /\ndraft: true\n/);
  assert.ok(output.endsWith('\n---\n\n## 标题\n\n正文\n'));

  const parsed = parseMarkdownFile(output);
  assert.equal(parsed.data.title, '测试文章');
  assert.equal(parsed.data.summary, '包含: 冒号与 # 号');
  assert.deepEqual(parsed.data.sources, [{ title: '来源', url: 'https://example.com' }]);
  assert.equal(parsed.body, '## 标题\n\n正文\n');
});

test('serializeMarkdown is stable and omits optional fields that are empty', () => {
  const meta = validatePost(postData({ tags: [], keyPoints: [] }));
  const once = serializeMarkdown(meta, '正文', { type: 'post' });
  const twice = serializeMarkdown(parseMarkdownFile(once).data, parseMarkdownFile(once).body, { type: 'post' });
  assert.equal(once, twice);
  assert.ok(!once.includes('\ntags:'));
  assert.ok(!once.includes('\ndraft:'));
});

test('formatValidationError summarises field errors', () => {
  try {
    validatePost({});
    assert.fail('expected validation error');
  } catch (error) {
    const text = formatValidationError(error);
    assert.match(text, /title: 必填/);
    assert.match(text, /date:/);
  }
});

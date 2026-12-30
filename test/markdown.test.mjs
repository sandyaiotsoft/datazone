import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown } from '../src/lib/markdown.mjs';

test('renderMarkdown disables raw HTML and dangerous link schemes', () => {
  const { html } = renderMarkdown(`## 安全测试

<script>alert('x')</script>

<img src=x onerror=alert(1)>

[危险链接](javascript:alert(1))

[数据链接](data:text/html;base64,PHNjcmlwdD4=)

[正常链接](https://example.com/docs)

![描述](./figure.png)
`);
  assert.ok(!html.includes("<script>alert"));
  assert.ok(!html.includes("<img src=x"));
  assert.ok(!html.includes('href="javascript:'));
  assert.ok(!html.includes('href="data:'));
  assert.ok(html.includes('href="https://example.com/docs"'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('loading="lazy"'));
  assert.ok(html.includes('decoding="async"'));
  assert.ok(html.includes('src="./figure.png"'));
});

test('renderMarkdown builds a TOC with stable unique ids and anchor links', () => {
  const { html, toc } = renderMarkdown(`## 第一节

正文

### 子节

### 子节

#### 细节

## 第一节
`);
  assert.deepEqual(
    toc.map((item) => ({ level: item.level, text: item.text })),
    [
      { level: 2, text: '第一节' },
      { level: 3, text: '子节' },
      { level: 3, text: '子节' },
      { level: 2, text: '第一节' },
    ],
  );
  const ids = toc.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes('第一节'));
  assert.ok(html.includes('class="heading-anchor"'));
  assert.ok(html.includes('href="#第一节-2"'));
  assert.ok(html.includes('<h4 id="细节">'));
});

test('renderMarkdown wraps tables, strips inline alignment styles and highlights code', () => {
  const { html } = renderMarkdown(`## 表格

| 名称 | 值 |
| :--- | ---: |
| 甲 | 1 |
| 乙 | 2 |

\`\`\`js
const answer = 42;
\`\`\`

\`\`\`unknownlang
<a>
\`\`\`
`);
  assert.ok(html.includes('<div class="table-wrap"'));
  assert.ok(html.includes('role="region"'));
  assert.ok(html.includes('class="align-right"'));
  assert.ok(!/\sstyle="/.test(html));
  assert.ok(html.includes('<figure class="code-block">'));
  assert.ok(html.includes('<figcaption class="code-lang">js</figcaption>'));
  assert.ok(html.includes('class="hljs language-js"'));
  assert.ok(html.includes('&lt;a&gt;'));
});

test('renderMarkdown keeps inline code, lists, quotes and links intact', () => {
  const { html } = renderMarkdown(`## 内容

一段 \`inline <code>\` 文本。

- 项目一
- 项目二

> 引用内容

---

[外部链接](https://example.com) 与 [相对链接](/archive/)。
`);
  assert.ok(html.includes('<code>inline &lt;code&gt;</code>'));
  assert.ok(html.includes('<ul>'));
  assert.ok(html.includes('<blockquote>'));
  assert.ok(html.includes('<hr>'));
  assert.ok(html.includes('href="/archive/"'));
  assert.ok(html.includes('href="https://example.com"'));
});

test('renderMarkdown escapes code without a language and keeps code text raw', () => {
  const { html } = renderMarkdown('```\n<script>alert(1)</script>\n```\n');
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!html.includes('<figcaption'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { md, plain, escapeHTML } from '../web/js/md.js';
test('headings, paragraphs, lists, quotes, rules and inline syntax', () => {
  const html = md(
    '# 제목\n\n**굵게** *기울임* ~~취소~~ `코드` [[Ctrl]]+[[C]]\n\n- 하나\n- 둘\n\n1. 순서\n\n> 인용\n\n---'
  );
  for (const tag of [
    'h2',
    'p',
    'strong',
    'em',
    'del',
    'code',
    'kbd',
    'ul',
    'ol',
    'blockquote',
    'hr',
  ])
    assert.match(html, new RegExp(`<${tag}[ >]`));
  assert.equal(plain('**안녕**'), '안녕');
  assert.equal(escapeHTML('"<>'), '&quot;&lt;&gt;');
});
test('tasks, aligned tables, callouts and toggles', () => {
  const html = md(
    '- [ ] 전\n- [x] 후\n\n| 왼쪽 | 가운데 | 오른쪽 |\n| :--- | :---: | ---: |\n| a | b | c |\n\n> [!TIP] 제목\n> 본문\n\n+++ 열기\n내용\n+++'
  );
  for (const fragment of [
    'disabled checked',
    'table-scroll',
    'text-align:center',
    'text-align:right',
    'callout tip',
    '<details>',
    '<summary>열기',
  ])
    assert.ok(html.includes(fragment), fragment);
  for (const kind of ['NOTE', 'IMPORTANT', 'WARNING', 'CAUTION'])
    assert.match(md(`> [!${kind}]\n> 내용`), /class="callout/);
});
test('code, terminal commands, console output and diff', () => {
  assert.match(
    md('```js app.js\nconst a = "<b>";\n```'),
    /<figure class="code"><figcaption><span>app.js/
  );
  assert.match(md('```bash\n# comment\necho hi\n\n```'), /data-copy="echo hi"/);
  const consoleHTML = md('```console\n$ echo hi\nhi\n```');
  assert.match(consoleHTML, /data-copy="echo hi"/);
  assert.match(consoleHTML, /class="terminal-line output"/);
  assert.match(md('```diff\n+new\n-old\n```'), /hl-ins/);
});
test('figures, cards and inline chips', () => {
  assert.match(
    md('![고양이](/uploads/a.gif "설명")'),
    /<figure class="image">.*a.gif.*<figcaption>설명/s
  );
  assert.match(md('https://github.com/o/r/issues/12'), /github-card.*o\/r#12/);
  assert.match(
    md('글 https://github.com/o/r/commit/abcdef123'),
    /o\/r@abcdef1/
  );
  assert.match(md('https://example.com/a'), /bookmark-card/);
  assert.match(md('글 https://example.com/a'), /bookmark-chip/);
  assert.match(md('[설명](https://github.com/o/r)'), /github-mark.*설명/);
});
test('XSS: links, image sources, attributes, code and table cells', () => {
  assert.doesNotMatch(md('[나쁨](javascript:alert(1))'), /href=/);
  for (const src of [
    'javascript:alert(1)',
    '//evil.test/x',
    'http://evil.test/x',
    '/uploads/\\evil',
  ])
    assert.doesNotMatch(md(`![x](${src})`), /<img/);
  const html = md(
    '[링크](https://example.com/"onmouseover="bad)\n\n![" alt](/uploads/a.png "<script>")\n\n```html\n<script>alert(1)</script>\n```\n\n| x |\n| --- |\n| <img src=x onerror=bad> |'
  );
  assert.doesNotMatch(html, /<script>|<img src=x|"onmouseover="bad/);
  assert.match(html, /&quot;/);
  assert.match(html, /&lt;img/);
  assert.doesNotMatch(md('[x](/\\evil.test)'), /href=/);
});

test('GitHub inline links skip unfurl while cards retain it', () => {
  assert.doesNotMatch(md('글 https://github.com/o/r'), /data-unfurl/);
  assert.match(md('https://github.com/o/r'), /data-unfurl/);
  assert.match(md('글 https://example.com'), /data-unfurl/);
});
test('unmatched brackets and deeply nested quotes remain bounded', () => {
  assert.doesNotThrow(() => md('['.repeat(100000)));
  assert.doesNotThrow(() => md('!['.repeat(50000)));
  assert.match(md('>'.repeat(10000) + '<script>'), /&lt;script&gt;/);
});

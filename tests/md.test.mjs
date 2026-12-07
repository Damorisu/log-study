import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { md, plain, escapeHTML } from '../web/js/md.js';
import { highlight } from '../web/js/highlight.js';

test('links, images and Markdown highlighting preserve baseline output', () => {
  const fixtures = JSON.parse(readFileSync(new URL('./fixtures/markdown-parity.json', import.meta.url), 'utf8'));
  for (const { source, html, text, highlighted, language = 'md' } of fixtures) {
    assert.equal(md(source), html, source);
    assert.equal(plain(source), text, source);
    assert.equal(highlight(source, language), highlighted, source);
  }
});

test('unfinished destinations and distinct backtick runs preserve literal output at scale', () => {
  for (const source of ['![a]('.repeat(10000), '[a]('.repeat(12500), '![a]('.repeat(10000) + ' '.repeat(50000)]) {
    assert.equal(md(source), `<p>${source}</p>`);
    assert.equal(plain(source, Infinity), source.trim());
    assert.equal(highlight(source, 'md'), source);
  }
  const ticks = Array.from({ length: 300 }, (_, i) => 'a' + '`'.repeat(i + 1)).join(' ') + 'a';
  assert.equal(highlight(ticks, 'md'), ticks);
});

test('CSS lookahead and URL punctuation preserve output at scale', () => {
  const repeats = 10000;
  assert.equal(
    highlight('a{' + 'x(;'.repeat(repeats), 'css'),
    '<span class="hl-g">a</span>{<span class="hl-g">x</span>(;' +
      '<span class="hl-f">x</span>(;'.repeat(repeats - 1)
  );
  const url = 'https://example.com/' + '.'.repeat(50000) + 'x';
  assert.equal(
    md('text ' + url),
    `<p>text <a class="link-chip bookmark-chip" href="${url}" target="_blank" rel="noopener noreferrer" data-unfurl="${url}"><span class="link-icon" aria-hidden="true">↗</span><span class="link-body"><strong data-title>example.com/${'.'.repeat(39)}</strong></span></a></p>`
  );
});

test('editor code font preserves fence counting across blank lines and line endings', async (t) => {
  const { mountEditors } = await import('../web/js/editor.js');
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  t.after(() => previous ? Object.defineProperty(globalThis, 'document', previous) : delete globalThis.document);
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement: () => ({ setAttribute() {}, addEventListener() {}, style: {} }),
  } });
  const handlers = new Map();
  let code;
  const ta = {
    value: '', selectionStart: 0, selectionEnd: 0,
    setAttribute() {}, removeAttribute() {},
    addEventListener: (event, handler) => handlers.set(event, handler),
    classList: { toggle(name, enabled) { assert.equal(name, 'md-code-input'); code = enabled; } },
  };
  const controls = { textarea: ta, '.md-toolbar': { addEventListener() {} }, '.md-tabs': { addEventListener() {} } };
  const editor = {
    dataset: {}, append() {}, addEventListener() {},
    classList: { contains: () => false },
    querySelector: selector => controls[selector],
  };
  mountEditors({ querySelectorAll: () => [editor] });
  for (const [value, expected] of [
    [' \n'.repeat(25000) + 'x', false],
    ['\u2028'.repeat(50000) + 'x', false],
    [' \r\n\t```js\r\ntext', true],
    ['```js\n\ntext\n \t```\n', false],
    ['prefix ```js\ntext', false],
    ['\u2029\u00a0```\u2028text', true],
  ]) {
    ta.value = value;
    ta.selectionStart = ta.selectionEnd = value.length;
    handlers.get('input')();
    assert.equal(code, expected);
    handlers.get('keyup')();
    assert.equal(code, expected);
  }
});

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
    'align-center',
    'align-right',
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

test('XSS payloads remain text in every Markdown container and code language', async () => {
  const { highlight } = await import('../web/js/highlight.js');
  const attack = '<img src=x onerror=alert(1)><svg onload=alert(1)>';
  for (const source of [attack, `# ${attack}`, `- ${attack}`, `> ${attack}`,
    `> [!TIP] ${attack}\n> ${attack}`, `+++ ${attack}\n${attack}\n+++`,
    `[[${attack}]]`, `| ${attack} |\n| :---: |\n| ${attack} |`,
    '```"><svg onload=alert(1)>\n' + attack + '\n```',
    '```js "><svg-onload=alert(1)>\n' + attack + '\n```',
    '```console\n$ ' + attack + '\n' + attack + '\n```',
    '```diff\n+' + attack + '\n-' + attack + '\n```',
    '![x](" onerror=alert(1))']) {
    assert.doesNotMatch(md(source), /<(?:img|svg)\b[^>]*\bon(?:error|load)=/i, source);
  }
  for (const lang of ['js', 'ts', 'rust', 'python', 'c', 'cpp', 'java', 'kotlin', 'go', 'sql', 'sh', 'json', 'yaml', 'toml', 'html', 'css', 'md', 'diff', 'dockerfile', '"><svg>'])
    assert.doesNotMatch(highlight(attack, lang), /<(?:img|svg)\b/i, lang);
  for (const url of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', '&#106;avascript:alert(1)', 'java&#x73;cript:alert(1)', 'data:text/html,<svg/onload=alert(1)>', '//evil.com', '/\\evil.com'])
    assert.doesNotMatch(md(`[a](${url})`), /href=/, url);
  assert.doesNotMatch(md('| <img src=x onerror=alert(1)> |\n| ---: |'), /style=|<img/);
  assert.match(md('[a](https://example.com)'), /target="_blank" rel="noopener noreferrer"/);
});

test('templates and profile URLs escape API and attribute payloads', async () => {
  const { html, toString, safeProfileURL } = await import('../web/js/ui.js');
  const attack = '"><img src=x onerror=alert(1)>';
  assert.doesNotMatch(toString(html`<p title="${attack}">${[attack, html`<b>${attack}</b>`]}</p>`), /<img/);
  for (const url of ['JaVaScRiPt:alert(1)', 'java\nscript:alert(1)', 'data:image/svg+xml,<svg onload=alert(1)>', '//evil.com', '&#106;avascript:alert(1)'])
    assert.equal(safeProfileURL(url), '');
  assert.equal(safeProfileURL('https://example.com/a'), 'https://example.com/a');
});

test('login and signup reject next paths that normalize to a network URL', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => null }));
  const oldLocation = Object.getOwnPropertyDescriptor(globalThis, 'location');
  Object.defineProperty(globalThis, 'location', { configurable: true, value: { origin: 'https://log.test' } });
  t.after(() => oldLocation ? Object.defineProperty(globalThis, 'location', oldLocation) : delete globalThis.location);
  const { routes } = await import('../web/js/views/account.js');
  for (const [, view] of routes.slice(0, 2)) {
    for (const next of ['//evil.com', '/a/..//evil.com', '/%2e//evil.com', '/a/%2e%2e//evil.com', '/\\evil.com', '/login', '/signup', 'javascript:alert(1)', '/\nevil.com'])
      assert.equal((await view.load({}, new URLSearchParams({ next }))).next, '/', next);
    assert.equal((await view.load({}, new URLSearchParams({ next: '/logs?x=1#comment-2' }))).next, '/logs?x=1#comment-2');
  }
});

test('unfurl titles, descriptions, images and GitHub chips use text and safe DOM URLs', async (t) => {
  const { hydrate } = await import('../web/js/embeds.js');
  const attack = '"><img src=x onerror=alert(1)>';
  const created = [];
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  t.after(() => oldDocument ? Object.defineProperty(globalThis, 'document', oldDocument) : delete globalThis.document);
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement(tag) {
    const node = { tag, prepend() {}, classList: { add() {} } };
    Object.defineProperty(node, 'innerHTML', { set() { assert.fail('HTML sink'); } });
    created.push(node);
    return node;
  } } });
  let serial = 0;
  for (const data of [
    { title: attack, description: attack, image: 'javascript:alert(1)', icon: 'data:image/svg+xml,<svg onload=alert(1)>' },
    { title: attack, image: 'https://example.com/" onerror=alert(1)' },
    { github: { type: 'repo', owner: attack, repo: attack, title: attack, description: attack, language: attack } },
    { github: { type: 'issue', title: attack } },
  ]) {
    const nodes = new Map();
    const el = { dataset: { unfurl: `https://example.com/${serial++}` },
      classList: { contains: () => true }, hasAttribute: (key) => key === 'data-unfurl',
      querySelector(selector) { if (!nodes.has(selector)) nodes.set(selector, { prepend() {}, remove() {} }); return nodes.get(selector); },
      append() {}, prepend() {} };
    t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => data }));
    hydrate({ querySelectorAll: () => [el] });
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(nodes.get('[data-title]').textContent.includes(attack));
    if (data.description || data.github?.description) assert.equal(nodes.get('.link-description').textContent, attack);
  }
  assert.equal(created.filter(n => n.tag === 'img').length, 1);
  assert.equal(created.find(n => n.tag === 'img').src, 'https://example.com/" onerror=alert(1)');
  assert.equal(created.find(n => n.tag === 'span').className, 'github-language-dot language--1');
});

test('clipboard fallback copies attack text without HTML or inline styles', async (t) => {
  const { hydrate } = await import('../web/js/embeds.js');
  const attack = '<img src=x onerror=alert(1)>';
  let click, area, appended = false, removed = false;
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  t.after(() => previous ? Object.defineProperty(globalThis, 'document', previous) : delete globalThis.document);
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement(tag) {
      assert.equal(tag, 'textarea');
      area = { select() {}, remove() { removed = true; } };
      Object.defineProperty(area, 'innerHTML', { set() { assert.fail('HTML sink'); } });
      Object.defineProperty(area, 'style', { get() { assert.fail('inline style'); } });
      return area;
    },
    body: { append() { appended = true; } },
    execCommand(command) { assert.equal(command, 'copy'); return true; },
  } });
  t.mock.method(globalThis, 'setTimeout', () => 0);
  const button = { dataset: { copy: attack }, hasAttribute: key => key === 'data-copy',
    addEventListener(event, handler) { assert.equal(event, 'click'); click = handler; } };
  hydrate({ querySelectorAll: () => [button] });
  await click();
  assert.equal(area.value, attack);
  assert.equal(area.className, 'clipboard-fallback');
  assert.ok(appended && removed);
  assert.equal(button.textContent, '복사됨');
});

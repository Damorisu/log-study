import { md } from './md.js';
import { hydrate } from './embeds.js';
import { icon } from './icons.js';
import { html } from './ui.js';

const commands = [
  ['h1', '제목 1', '큰 제목', 'h1 heading', '# '],
  ['h2', '제목 2', '중간 제목', 'h2 heading', '## '],
  ['h3', '제목 3', '작은 제목', 'h3 heading', '### '],
  ['list', '목록', '글머리 목록', 'list bullet', '- '],
  ['number', '번호 목록', '순서 있는 목록', 'number ordered', '1. '],
  ['todo', '할 일', '체크 목록', 'todo task', '- [ ] '],
  ['quote', '인용', '인용문', 'quote', '> '],
  ['note', '콜아웃 · 노트', '정보 강조', 'callout note', '> [!NOTE]\n> '],
  ['tip', '콜아웃 · 팁', '유용한 팁', 'callout tip', '> [!TIP]\n> '],
  [
    'warning',
    '콜아웃 · 주의',
    '주의할 내용',
    'callout warning',
    '> [!WARNING]\n> ',
  ],
  ['code', '코드 블록', '언어를 지정하는 코드', 'code fence', '```text\n\n```'],
  [
    'terminal',
    '터미널 명령',
    '셸 명령 입력',
    'sh bash terminal shell',
    '```sh\n\n```',
  ],
  [
    'table',
    '표',
    '2 × 2 표',
    'table',
    '| 열 1 | 열 2 |\n| --- | --- |\n| 내용 | 내용 |\n| 내용 | 내용 |',
  ],
  ['toggle', '토글', '접었다 펼치는 내용', 'toggle details', '+++ 제목\n\n+++'],
  ['hr', '구분선', '문단 나누기', 'hr divider', '---'],
  ['image', '이미지 업로드', '이미지 또는 GIF', 'image gif upload', ''],
  ['card', '링크 카드', 'URL 미리보기 카드', 'link bookmark', 'https://'],
  ['github', 'GitHub 링크', '저장소·이슈 URL', 'github', 'https://github.com/'],
];
const tools = [
  ['bold', '굵게', 'B'],
  ['italic', '기울임', 'I'],
  ['strike', '취소선', '⇧X'],
  ['inline', '인라인 코드', 'E'],
  ['link', '링크', 'K'],
  ['h2', '제목', ''],
  ['quote', '인용', ''],
  ['list', '목록', ''],
  ['number', '번호 목록', ''],
  ['todo', '할 일', ''],
  ['code', '코드 블록', ''],
  ['terminal', '터미널', ''],
  ['note', '콜아웃', ''],
  ['table', '표', ''],
  ['toggle', '토글', ''],
  ['image', '이미지', ''],
];
export function toolbar(compact) {
  const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? 'Cmd' : 'Ctrl';
  return html`<div class="md-toolbar" role="toolbar" aria-label="Markdown 도구">
    ${tools
      .filter(
        (t) =>
          !compact || ['bold', 'inline', 'link', 'code', 'image'].includes(t[0])
      )
      .map(
        ([id, label, key]) =>
          html`<button
            type="button"
            data-command="${id}"
            title="${label}${key ? ` (${mod}+${key})` : ''}"
            aria-label="${label}"
          >
            ${icon(id, 'md-icon')}
          </button>`
      )}<span class="md-command-hint"><kbd>/</kbd> 명령</span>
  </div>`;
}
let serial = 0;
export function mountEditors(root) {
  for (const editor of root.querySelectorAll('[data-md-editor]')) {
    if (editor.dataset.mounted) continue;
    editor.dataset.mounted = 'true';
    const ta = editor.querySelector('textarea'),
      preview = editor.querySelector('.md-preview');
    const bar = editor.querySelector('.md-toolbar');
    const menu = document.createElement('div');
    menu.className = 'md-command-menu';
    menu.id = `md-menu-${++serial}`;
    menu.hidden = true;
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', 'Markdown 명령');
    editor.append(menu);
    ta.setAttribute('aria-controls', menu.id);
    ta.setAttribute('aria-expanded', 'false');
    ta.setAttribute('aria-autocomplete', 'list');
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = 'image/png,image/jpeg,image/gif,image/webp';
    picker.multiple = true;
    picker.hidden = true;
    editor.append(picker);
    let active = 0,
      matches = [],
      slash = null,
      timer,
      mode = 'write',
      dismissed = null,
      dragDepth = 0;
    const follow = () => {
      if (mode !== 'split') return;
      const room = ta.scrollHeight - ta.clientHeight;
      preview.scrollTop = room > 0 ? (ta.scrollTop / room) * (preview.scrollHeight - preview.clientHeight) : 0;
    };
    const layout = () => {
      if (mode !== 'split') return;
      if (!matchMedia('(min-width: 1100px)').matches) {
        editor.querySelector('[data-tab="write"]').click();
        return;
      }
      const rect = editor.getBoundingClientRect();
      const margin = parseFloat(getComputedStyle(editor).marginLeft) || 0;
      editor.style.setProperty('--split-offset', `${(document.documentElement.clientWidth - rect.width) / 2 - rect.left + margin}px`);
      follow();
    };
    let observer;
    const watchLayout = () => {
      if (observer) return;
      observer = new ResizeObserver(() =>
        requestAnimationFrame(() => {
          if (!editor.isConnected) observer.disconnect();
          else layout();
        })
      );
      observer.observe(editor);
      observer.observe(document.documentElement);
    };
    const render = () => {
      preview.innerHTML =
        md(ta.value) || '<p class="empty">미리 볼 내용이 없습니다.</p>';
      hydrate(preview);
      follow();
    };
    function resize() {
      if (ta.hidden || !editor.classList.contains('md-compact')) return;
      const line = parseFloat(getComputedStyle(ta).lineHeight) || 25.5;
      ta.style.height = 'auto';
      ta.style.height = `${Math.max(
        line * 4 + 24,
        Math.min(ta.scrollHeight, line * 16 + 24)
      )}px`;
    }
    let changeRange = null;
    function edit(
      text,
      start = ta.selectionStart,
      end = ta.selectionEnd,
      selectStart = text.length,
      selectEnd = selectStart
    ) {
      ta.focus();
      ta.setSelectionRange(start, end);
      const before = ta.value;
      changeRange = { start, end };
      let done = false;
      try {
        done = document.execCommand('insertText', false, text);
      } catch {}
      if (!done && ta.value === before) {
        ta.setRangeText(text, start, end, 'end');
        ta.dispatchEvent(new Event('input', { bubbles: true }));
      }
      changeRange = null;
      ta.setSelectionRange(start + selectStart, start + selectEnd);
      resize();
    }
    function close() {
      menu.hidden = true;
      slash = null;
      ta.setAttribute('aria-expanded', 'false');
      ta.removeAttribute('aria-activedescendant');
    }
    function position() {
      const mirror = document.createElement('div'),
        style = getComputedStyle(ta);
      for (const key of [
        'font',
        'lineHeight',
        'letterSpacing',
        'padding',
        'border',
        'boxSizing',
        'tabSize',
        'wordSpacing',
      ])
        mirror.style[key] = style[key];
      Object.assign(mirror.style, {
        position: 'fixed',
        visibility: 'hidden',
        whiteSpace: 'pre-wrap',
        overflowWrap: 'break-word',
        width: `${
          ta.clientWidth +
          parseFloat(style.borderLeftWidth) +
          parseFloat(style.borderRightWidth)
        }px`,
        left: '0',
        top: '0',
      });
      mirror.textContent = ta.value.slice(0, ta.selectionStart);
      const marker = document.createElement('span');
      marker.textContent = '\u200b';
      mirror.append(marker);
      document.body.append(mirror);
      const r = marker.getBoundingClientRect(),
        tr = ta.getBoundingClientRect(),
        er = editor.getBoundingClientRect();
      const x = tr.left - er.left + r.left - ta.scrollLeft,
        y =
          tr.top - er.top + r.top - ta.scrollTop + parseFloat(style.lineHeight);
      menu.style.left = `${Math.max(
        0,
        Math.min(x, editor.clientWidth - Math.min(340, editor.clientWidth))
      )}px`;
      menu.style.top = `${Math.max(0, y)}px`;
      mirror.remove();
    }
    function showMenu() {
      if (ta.selectionStart !== ta.selectionEnd) return close();
      const before = ta.value.slice(0, ta.selectionStart),
        found = before.match(/(?:^|\s)\/([^\s/]*)$/);
      if (!found || dismissed === before) return close();
      const start = before.length - found[1].length - 1;
      // 낱말 첫머리가 맞는 항목을 앞에 둔다: /te → 터미널(terminal)이 인용(quote)보다 먼저.
      const query = found[1].toLowerCase();
      const words = (c) => `${c[1]} ${c[2]} ${c[3]}`.toLowerCase();
      const list = commands
        .filter((c) => words(c).includes(query))
        .map((c, i) => [c, words(c).split(/[\s·]+/).some((w) => w.startsWith(query)) ? 0 : 1, i])
        .sort((a, b) => a[1] - b[1] || a[2] - b[2])
        .map(([c]) => c);
      if (!list.length) return close();
      if (slash !== start) active = 0;
      slash = start;
      matches = list;
      active = Math.min(active, list.length - 1);
      menu.replaceChildren(
        ...list.map((c, i) => {
          const option = document.createElement('div');
          option.id = `${menu.id}-${i}`;
          option.setAttribute('role', 'option');
          option.setAttribute('aria-selected', String(i === active));
          const title = document.createElement('strong');
          title.textContent = c[1];
          const desc = document.createElement('small');
          desc.textContent = c[2];
          option.append(title, desc);
          option.addEventListener('mousedown', (e) => e.preventDefault());
          option.addEventListener('click', () => choose(c[0]));
          return option;
        })
      );
      menu.hidden = false;
      ta.setAttribute('aria-expanded', 'true');
      ta.setAttribute('aria-activedescendant', `${menu.id}-${active}`);
      position();
      menu.children[active]?.scrollIntoView({ block: 'nearest' });
    }
    function choose(id) {
      const start = slash ?? ta.selectionStart,
        end = ta.selectionEnd,
        selection = ta.value.slice(start, end);
      close();
      if (id === 'image') {
        if (start !== end && selection.startsWith('/')) edit('', start, end);
        picker.click();
        return;
      }
      const wraps = { bold: '**', italic: '*', strike: '~~', inline: '`' };
      if (wraps[id]) {
        const w = wraps[id];
        edit(
          w + selection + w,
          start,
          end,
          w.length,
          w.length + selection.length
        );
        return;
      }
      if (id === 'link') {
        const text = `[${selection}]()`;
        edit(text, start, end, text.length - 1);
        return;
      }
      const c = commands.find((c) => c[0] === id);
      if (!c) return;
      let text = c[4],
        offset = text.length,
        length = 0;
      if (id === 'code') {
        offset = 3;
        length = 4;
      }
      if (id === 'terminal') offset = 6;
      if (id === 'toggle') {
        offset = 4;
        length = 2;
      }
      const prefix = ta.value.slice(0, start),
        suffix = ta.value.slice(end);
      const lead = prefix && !prefix.endsWith('\n') ? '\n' : '';
      const card = ['card', 'github'].includes(id);
      const leading =
        card && prefix && !prefix.endsWith('\n\n')
          ? prefix.endsWith('\n')
            ? '\n'
            : '\n\n'
          : lead;
      const trailing = card
        ? '\n\n'
        : suffix && !suffix.startsWith('\n')
        ? '\n'
        : '';
      edit(
        leading + text + trailing,
        start,
        end,
        leading.length + offset,
        leading.length + offset + length
      );
    }
    bar.addEventListener('mousedown', (e) => {
      if (e.target.closest('button')) e.preventDefault();
    });
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-command]');
      if (b) choose(b.dataset.command);
    });
    function status(message) {
      const el = editor.closest('form')?.querySelector('.form-status');
      if (el) el.textContent = message;
    }
    const pending = new Set();
    let uploading = 0;
    async function upload(files) {
      for (const file of files) {
        if (
          !['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(
            file.type
          )
        ) {
          status(
            `${file.name}: PNG, JPEG, GIF, WebP 이미지만 올릴 수 있습니다.`
          );
          continue;
        }
        if (file.size > 10 * 1024 * 1024) {
          status(`${file.name}: 10 MiB 이하만 올릴 수 있습니다.`);
          continue;
        }
        // 같은 이름의 파일도 각각의 자리표시 범위를 추적한다.
        const name = file.name.replace(/[\[\]\\\r\n]/g, '_');
        const start = ta.selectionStart,
          stop = ta.selectionEnd,
          before = ta.value.slice(0, start),
          after = ta.value.slice(stop),
          lead = !before || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n',
          tail = !after || after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n',
          wrap = (text) => `${lead}${text}${tail}`,
          placeholder = wrap(`![업로드 중: ${name}]()`);
        edit(placeholder, start, stop);
        const item = {
          start,
          end: start + placeholder.length,
          text: placeholder,
        };
        pending.add(item);
        editor.dataset.uploading = String(++uploading);
        try {
          const res = await fetch('/api/uploads', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'x-log-study': '1', 'content-type': file.type },
            body: file,
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok)
            throw new Error(data.error || `업로드 실패 (${res.status})`);
          if (
            typeof data.url !== 'string' ||
            !/^\/uploads\/[a-zA-Z0-9._-]+$/.test(data.url)
          )
            throw new Error('업로드 주소가 올바르지 않습니다.');
          replaceUpload(item, wrap(`![${name}](${data.url})`));
        } catch (error) {
          replaceUpload(item, '');
          status(error.message || '이미지 업로드에 실패했습니다.');
        } finally {
          pending.delete(item);
          editor.dataset.uploading = String(--uploading);
        }
      }
    }
    function replaceUpload(item, text) {
      if (
        !editor.isConnected ||
        !pending.has(item) ||
        ta.value.slice(item.start, item.end) !== item.text
      )
        return;
      const a = ta.selectionStart,
        b = ta.selectionEnd,
        focused = document.activeElement;
      const start = item.start,
        end = item.end;
      pending.delete(item);
      edit(text, start, end);
      const adjust = (n) =>
        n <= start
          ? n
          : n >= end
          ? n + text.length - (end - start)
          : start + text.length;
      ta.setSelectionRange(adjust(a), adjust(b));
      if (focused !== ta) {
        ta.blur();
        focused?.focus({ preventScroll: true });
      }
    }
    let previous = ta.value;
    ta.addEventListener('beforeinput', (e) => {
      if (e.inputType.startsWith('insert'))
        changeRange = { start: ta.selectionStart, end: ta.selectionEnd };
    });
    ta.addEventListener('input', () => {
      const next = ta.value;
      if (pending.size) {
        let a = 0, oldEnd = previous.length, newEnd = next.length;
        if (changeRange) {
          a = changeRange.start;
          oldEnd = changeRange.end;
          newEnd = oldEnd + next.length - previous.length;
        } else {
          while (a < previous.length && a < next.length && previous[a] === next[a]) a++;
          while (oldEnd > a && newEnd > a && previous[oldEnd - 1] === next[newEnd - 1]) {
            oldEnd--;
            newEnd--;
          }
        }
        for (const p of pending) {
          if (oldEnd <= p.start) {
            p.start += newEnd - oldEnd;
            p.end += newEnd - oldEnd;
          } else if (a < p.end) pending.delete(p);
        }
      }
      changeRange = null;
      previous = next;
      dismissed = null;
      resize();
      showMenu();
      clearTimeout(timer);
      if (mode !== 'write') timer = setTimeout(render, 150);
    });
    picker.addEventListener('change', () => {
      upload(Array.from(picker.files));
      picker.value = '';
    });
    ta.addEventListener('paste', (e) => {
      const files = Array.from(e.clipboardData?.items || [])
        .filter((i) => i.kind === 'file' && i.type.startsWith('image/'))
        .map((i) => i.getAsFile())
        .filter(Boolean);
      if (files.length) {
        e.preventDefault();
        upload(files);
        return;
      }
      const url = e.clipboardData?.getData('text/plain').trim();
      if (
        ta.selectionEnd > ta.selectionStart &&
        /^https?:\/\/\S+$/i.test(url || '')
      ) {
        e.preventDefault();
        const text = ta.value.slice(ta.selectionStart, ta.selectionEnd);
        edit(`[${text}](${url.replace(/\)/g, '%29')})`);
      }
    });
    editor.addEventListener('dragenter', (e) => {
      if (Array.from(e.dataTransfer?.types || []).includes('Files')) {
        e.preventDefault();
        dragDepth++;
        editor.classList.add('md-dragging');
      }
    });
    editor.addEventListener('dragover', (e) => {
      if (Array.from(e.dataTransfer?.types || []).includes('Files')) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }
    });
    editor.addEventListener('dragleave', () => {
      if (--dragDepth <= 0) {
        dragDepth = 0;
        editor.classList.remove('md-dragging');
      }
    });
    editor.addEventListener('drop', (e) => {
      dragDepth = 0;
      editor.classList.remove('md-dragging');
      if (e.dataTransfer?.files.length) {
        e.preventDefault();
        upload(Array.from(e.dataTransfer.files));
      }
    });
    ta.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (
        !menu.hidden &&
        ['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(e.key)
      ) {
        e.preventDefault();
        if (e.key === 'Escape') {
          dismissed = ta.value.slice(0, ta.selectionStart);
          close();
        } else if (e.key === 'Enter' || e.key === 'Tab')
          choose(matches[active][0]);
        else {
          active =
            (active + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) %
            matches.length;
          showMenu();
        }
        return;
      }
      const mod = /Mac|iPhone|iPad/.test(navigator.platform)
        ? e.metaKey
        : e.ctrlKey;
      const shortcut = {
        b: 'bold',
        i: 'italic',
        e: 'inline',
        k: 'link',
        x: 'strike',
      }[e.key.toLowerCase()];
      if (
        mod &&
        !e.altKey &&
        shortcut &&
        (e.key.toLowerCase() === 'x' ? e.shiftKey : !e.shiftKey)
      ) {
        e.preventDefault();
        choose(shortcut);
        return;
      }
      const start = ta.selectionStart,
        end = ta.selectionEnd,
        lineStart = ta.value.lastIndexOf('\n', start - 1) + 1;
      const lineEnd = ta.value.indexOf('\n', start),
        line = ta.value.slice(lineStart, lineEnd < 0 ? undefined : lineEnd);
      const inCode =
        (ta.value.slice(0, lineStart).match(/^[^\S\r\n\u2028\u2029]*```/gm) || []).length % 2 ===
        1;
      const match = line.match(
        /^(\s*)(?:([-+*]) (\[[ xX]\] )?|(\d+)\. |(>) ?)(.*)$/
      );
      if (e.key === 'Tab' && (inCode || match)) {
        e.preventDefault();
        if (start === end && !e.shiftKey) edit('  ');
        else {
          const last = ta.value.indexOf('\n', end - 1),
            stop = last < 0 ? ta.value.length : last;
          const block = ta.value.slice(lineStart, stop);
          const changed = block
            .split('\n')
            .map((l) => (e.shiftKey ? l.replace(/^( {1,2}|\t)/, '') : '  ' + l))
            .join('\n');
          edit(changed, lineStart, stop, 0, changed.length);
        }
      }
      if (
        e.key === 'Enter' &&
        !e.shiftKey &&
        !mod &&
        !inCode &&
        match &&
        start === end
      ) {
        e.preventDefault();
        if (!match[6].trim()) edit('', lineStart, start);
        else {
          const prefix = match[2]
            ? `${match[2]} ${match[3] ? '[ ] ' : ''}`
            : match[4]
            ? `${Number(match[4]) + 1}. `
            : '> ';
          edit('\n' + match[1] + prefix);
        }
      }
    });
    ta.addEventListener('click', () => {
      dismissed = null;
      showMenu();
    });
    ta.addEventListener('scroll', () => {
      if (!menu.hidden) position();
      follow();
    });
    ta.addEventListener('blur', close);
    const tabs = editor.querySelector('.md-tabs');
    tabs.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      const visible = Array.from(tabs.querySelectorAll('[data-tab]')).filter(
        (tab) => tab.getClientRects().length
      );
      const index = visible.indexOf(e.target);
      if (index < 0) return;
      e.preventDefault();
      const next =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
          ? visible.length - 1
          : (index + (e.key === 'ArrowRight' ? 1 : -1) + visible.length) %
            visible.length;
      visible[next].focus();
      visible[next].click();
    });
    tabs.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-tab]');
      if (!tab) return;
      mode = tab.dataset.tab;
      close();
      for (const b of editor.querySelectorAll('[data-tab]'))
        b.setAttribute('aria-selected', String(b === tab));
      editor.classList.toggle('md-split', mode === 'split');
      const writeHeight = !ta.hidden
        ? ta.getBoundingClientRect().bottom - bar.getBoundingClientRect().top
        : null;
      if (mode !== 'preview') preview.style.height = '';
      else if (writeHeight !== null) preview.style.height = `${writeHeight}px`;
      ta.hidden = mode === 'preview';
      bar.hidden = mode === 'preview';
      preview.hidden = mode === 'write';
      if (mode !== 'write') render();
      resize();
      layout();
      if (mode === 'split') {
        watchLayout();
        editor.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      }
    });
    resize();
  }
}

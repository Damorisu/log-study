import { escapeHTML, highlight, langLabel } from './highlight.js';
export { escapeHTML };
const safeURL = (s) =>
  /^(https?:\/\/|\/(?!\/)|#)/i.test(s) && !/[\\\s\u0000-\u001f\u007f]/.test(s);
const safeImage = (s) => safeURL(s) && /^(https:\/\/|\/uploads\/)/i.test(s);
const githubMark =
  '<svg class="github-mark" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 1a11 11 0 0 0-3.5 21.4v-3c-3 .6-3.7-1.3-3.7-1.3-.5-1.3-1.2-1.6-1.2-1.6-1-.7.1-.7.1-.7 1.1.1 1.7 1.1 1.7 1.1 1 1.7 2.5 1.2 3.1.9.1-.7.4-1.2.7-1.5-2.4-.3-5-1.2-5-5.5 0-1.2.4-2.2 1.1-3-.1-.3-.5-1.4.1-3 0 0 .9-.3 3 1.1a10 10 0 0 1 5.8 0c2.1-1.4 3-1.1 3-1.1.6 1.6.2 2.7.1 3 .7.8 1.1 1.8 1.1 3 0 4.3-2.6 5.2-5 5.5.4.3.7 1 .7 2v4A11 11 0 0 0 12 1Z"/></svg>';
function githubInfo(url) {
  try {
    const u = new URL(url);
    if (u.hostname.toLowerCase() !== 'github.com') return null;
    const [owner, repo, kind, number, ...rest] = u.pathname
      .split('/')
      .filter(Boolean);
    const type = !repo
      ? 'user'
      : !kind
      ? 'repo'
      : { issues: 'issue', pull: 'pull', commit: 'commit', blob: 'file' }[
          kind
        ] || 'other';
    const label =
      type === 'user'
        ? `@${owner || 'github'}`
        : ['issue', 'pull'].includes(type)
        ? `${owner}/${repo}#${number}`
        : type === 'commit'
        ? `${owner}/${repo}@${(number || '').slice(0, 7)}`
        : type === 'file'
        ? `${repo}/${rest.join('/')}`
        : `${owner}/${repo}`;
    return { type, path: rest.join('/'), ref: number, label };
  } catch {
    return null;
  }
}
function link(url, label, automatic = false, card = false) {
  if (!safeURL(url)) return escapeHTML(label);
  const gh = githubInfo(url),
    external = /^https?:/i.test(url);
  let domain = '',
    short = label;
  if (external) {
    try {
      const u = new URL(url);
      domain = u.hostname;
      short = domain + (u.pathname === '/' ? '' : u.pathname.slice(0, 40));
    } catch {
      return escapeHTML(label);
    }
  }
  const cls = card
    ? `link-card ${gh ? 'github-card' : 'bookmark-card'}`
    : gh
    ? 'link-chip github-chip'
    : automatic
    ? 'link-chip bookmark-chip'
    : '';
  const unfurl =
    external && (card || (automatic && !gh))
      ? ` data-unfurl="${escapeHTML(url)}"`
      : '';
  const title = gh && automatic ? gh.label : automatic && !card ? short : label;
  return `<a class="${cls}" href="${escapeHTML(url)}"${
    external ? ' target="_blank" rel="noopener noreferrer"' : ''
  }${unfurl}>${
    gh
      ? githubMark
      : automatic && !card
      ? '<span class="link-icon" aria-hidden="true">↗</span>'
      : ''
  }<span class="link-body"><strong data-title>${escapeHTML(
    card && gh ? gh.label : title
  )
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')}</strong>${
    card
      ? `<span class="link-description"></span><span class="link-meta">${
          !gh
            ? '<span class="bookmark-fallback" aria-hidden="true">↗</span>'
            : ''
        }${escapeHTML(
          gh
            ? [gh.type, gh.path, gh.type === 'file' ? gh.ref : '']
                .filter(Boolean)
                .join(' · ')
            : domain
        )}</span>`
      : ''
  }</span></a>`;
}
const imagePattern = /^!\[([^\[\]]*)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)$/;
function imageHTML(alt, src, title) {
  return safeImage(src)
    ? `<img src="${escapeHTML(src)}" alt="${escapeHTML(alt)}"${
        title ? ` title="${escapeHTML(title)}"` : ''
      } loading="lazy" referrerpolicy="no-referrer" data-zoom tabindex="0" role="button" aria-label="${escapeHTML(
        alt || '이미지 확대'
      )}">`
    : escapeHTML(alt);
}
function replaceLinks(text, kind, save) {
  const image = kind === 'image',
    plain = kind === 'plain';
  const pattern = image
    ? /!\[([^\[\]]*)\]\(/g
    : plain
    ? /!?\[([^\[\]]+)\]\(/g
    : /\[([^\[\]]+)\]\(/g;
  let match = pattern.exec(text);
  if (!match) return text;
  const ends = new Uint32Array(text.length + 1);
  ends[text.length] = text.length;
  let delimiter = text.length;
  for (let i = text.length - 1; i >= 0; i--) {
    const c = text[i],
      space = !plain && /\s/.test(c);
    if (c === ')' || space) ends[i] = i;
    else if (!image && !plain && c === '(')
      ends[i] = text[delimiter] === ')' ? ends[delimiter + 1] : i;
    else ends[i] = ends[i + 1];
    if (c === '(' || c === ')' || space) delimiter = i;
  }
  const out = [];
  let from = 0,
    boundary = -1,
    titleEnd = -1,
    title,
    quoteEnd = 0;
  do {
    const start = pattern.lastIndex,
      urlEnd = ends[start];
    if (!plain && start === urlEnd) continue;
    let end = text[urlEnd] === ')' ? urlEnd + 1 : -1;
    if (image && end === -1) {
      if (boundary !== urlEnd) {
        boundary = urlEnd;
        titleEnd = -1;
        let opening = urlEnd;
        while (opening < text.length && /\s/.test(text[opening])) opening++;
        if (text[opening] === '"') {
          if (quoteEnd <= opening) {
            quoteEnd = text.indexOf('"', opening + 1);
            if (quoteEnd === -1) quoteEnd = text.length;
          }
          if (text[quoteEnd + 1] === ')') {
            title = text.slice(opening + 1, quoteEnd);
            titleEnd = quoteEnd + 2;
          }
        }
      }
      end = titleEnd;
    }
    if (end === -1) continue;
    const label = match[1],
      url = text.slice(start, urlEnd);
    out.push(
      text.slice(from, match.index),
      plain ? label : save(image
        ? imageHTML(label, url, end === urlEnd + 1 ? undefined : title)
        : link(url, label, label === url))
    );
    from = pattern.lastIndex = end;
  } while ((match = pattern.exec(text)));
  out.push(text.slice(from));
  return out.join('');
}
function inline(text) {
  const tokens = [];
  const save = (html) => `\u0000${tokens.push(html) - 1}\u0000`;
  let s = text
    .replace(/\u0000/g, '')
    .replace(/`([^`]+)`/g, (_, v) => save(`<code>${escapeHTML(v)}</code>`));
  s = replaceLinks(s, 'image', save);
  s = s.replace(/\[\[([^\[\]]+)\]\]/g, (_, k) =>
    save(`<kbd>${escapeHTML(k)}</kbd>`)
  );
  s = replaceLinks(s, 'link', save);
  s = s.replace(/https?:\/\/[^\s<>\u0000]+/g, (raw) => {
    let end = raw.length;
    while (end > 0 && /[.,!?:;]/.test(raw[end - 1])) end--;
    const u = raw.slice(0, end);
    return save(link(u, u, true)) + raw.slice(u.length);
  });
  s = escapeHTML(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, n) => tokens[Number(n)]);
}
function codeBlock(code, info) {
  const [lang = '', filename] = info.trim().split(/\s+/);
  const terminal = /^(sh|bash|shell|zsh|terminal|console)$/i.test(lang);
  let copy = code,
    body;
  if (terminal) {
    const commands = [];
    body = code
      .split('\n')
      .map((line) => {
        const command =
          lang.toLowerCase() === 'console'
            ? line.startsWith('$ ')
            : !!line.trim() && !/^\s*#/.test(line);
        const value = command ? line.replace(/^\$ /, '') : line;
        if (command) commands.push(value);
        return `<span class="terminal-line ${command ? 'command' : 'output'}">${
          command ? '<span class="prompt" aria-hidden="true">$ </span>' : ''
        }${highlight(value, command ? 'sh' : '')}</span>`;
      })
      .join('\n');
    copy = commands.join('\n');
  } else body = highlight(code, lang);
  return `<figure class="code${
    terminal ? ' terminal' : ''
  }"><figcaption><span>${
    terminal
      ? '▲ terminal'
      : escapeHTML(filename || langLabel(lang) || lang || 'code')
  }</span><button type="button" data-copy="${escapeHTML(
    copy
  )}">복사</button></figcaption><pre><code>${body}</code></pre></figure>`;
}
const cells = (line) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((s) => s.trim().replace(/\\\|/g, '|'));
const tableRule = (line) =>
  line?.includes('|') && cells(line).every((s) => /^:?-{3,}:?$/.test(s));
const blockStart = (line) =>
  /^(```|\+\+\+\s|#{1,4}\s|>|\s*[-*+]\s+|\s*\d+[.)]\s+|\s*([-*_])(\s*\2){2,}\s*$)/.test(
    line
  );
export function md(src, depth = 0) {
  if (depth >= 32) return `<p>${escapeHTML(src)}</p>`;
  const lines = String(src).replace(/\r\n?/g, '\n').split('\n'),
    out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    let m;
    if (!line.trim()) {
      i++;
      continue;
    }
    if ((m = /^```(.*)$/.exec(line))) {
      const buf = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i]))
        buf.push(lines[i++]);
      if (i < lines.length) i++;
      out.push(codeBlock(buf.join('\n'), m[1]));
    } else if ((m = /^\+\+\+\s+(.+)$/.exec(line))) {
      const buf = [];
      i++;
      while (i < lines.length && lines[i].trim() !== '+++')
        buf.push(lines[i++]);
      i++;
      out.push(
        `<details><summary>${inline(m[1])}</summary>${md(
          buf.join('\n'),
          depth + 1
        )}</details>`
      );
    } else if ((m = /^(#{1,4})\s+(.*)$/.exec(line))) {
      const n = m[1].length + 1;
      out.push(`<h${n}>${inline(m[2])}</h${n}>`);
      i++;
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      out.push('<hr>');
      i++;
    } else if (line.startsWith('>')) {
      const buf = [];
      while (i < lines.length && lines[i].startsWith('>'))
        buf.push(lines[i++].replace(/^>\s?/, ''));
      const call = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i.exec(
        buf[0]
      );
      if (call) {
        const type = call[1].toLowerCase(),
          labels = {
            note: '노트',
            tip: '팁',
            important: '중요',
            warning: '주의',
            caution: '위험',
          },
          icons = {
            note: '■',
            tip: '✓',
            important: '▲',
            warning: '▲',
            caution: 'ø',
          };
        buf.shift();
        out.push(
          `<aside class="callout ${type}"><strong class="callout-title">${
            icons[type]
          } ${inline(call[2] || labels[type])}</strong>${md(
            buf.join('\n'),
            depth + 1
          )}</aside>`
        );
      } else
        out.push(`<blockquote>${md(buf.join('\n'), depth + 1)}</blockquote>`);
    } else if (tableRule(lines[i + 1])) {
      const headers = cells(line),
        align = cells(lines[i + 1]).map((s) =>
          s.startsWith(':')
            ? s.endsWith(':')
              ? 'center'
              : 'left'
            : s.endsWith(':')
            ? 'right'
            : 'left'
        );
      i += 2;
      const row = (values, tag) =>
        `<tr>${headers
          .map(
            (_, n) =>
              `<${tag} class="align-${align[n] || 'left'}">${inline(
                values[n] || ''
              )}</${tag}>`
          )
          .join('')}</tr>`;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|'))
        rows.push(row(cells(lines[i++]), 'td'));
      out.push(
        `<div class="table-scroll"><table><thead>${row(
          headers,
          'th'
        )}</thead><tbody>${rows.join('')}</tbody></table></div>`
      );
    } else if (/^\s*(?:[-*+]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s*\d/.test(line),
        re = ordered ? /^\s*\d+[.)]\s+/ : /^\s*[-*+]\s+/,
        items = [];
      while (i < lines.length && re.test(lines[i])) {
        const value = lines[i++].replace(re, ''),
          task = /^\[([ xX])\]\s+(.*)$/.exec(value);
        items.push(
          task
            ? `<li class="task"><input type="checkbox" disabled${
                task[1].toLowerCase() === 'x' ? ' checked' : ''
              } aria-label="${task[1] === ' ' ? '미완료' : '완료'}">${inline(
                task[2]
              )}</li>`
            : `<li>${inline(value)}</li>`
        );
      }
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}>${items.join('')}</${tag}>`);
    } else {
      const buf = [lines[i++]];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !blockStart(lines[i]) &&
        !tableRule(lines[i + 1])
      )
        buf.push(lines[i++]);
      const value = buf.join(' '),
        img = imagePattern.exec(value);
      if (img && safeImage(img[2]))
        out.push(
          `<figure class="image">${imageHTML(img[1], img[2], img[3])}${
            img[3] ? `<figcaption>${escapeHTML(img[3])}</figcaption>` : ''
          }</figure>`
        );
      else if (/^https?:\/\/\S+$/.test(value) && safeURL(value))
        out.push(link(value, value, true, true));
      else out.push(`<p>${inline(value)}</p>`);
    }
  }
  return out.join('\n');
}
export function plain(src, max = 140) {
  const s = replaceLinks(
    String(src)
      .replace(/```[\s\S]*?(```|$)/g, ' ')
      .replace(/`([^`]*)`/g, '$1'),
    'plain'
  )
    .replace(/^\s*(#{1,6}|>|[-*+]|\d+[.)])\s+/gm, '')
    .replace(/[*_~]{1,2}([^*_~]+)[*_~]{1,2}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return s.length > max ? `${s.slice(0, max).trimEnd()}…` : s;
}

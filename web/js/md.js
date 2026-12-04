// 필요한 문법만 다루는 Markdown 변환기. 모든 글자를 먼저 이스케이프한 뒤 태그를 만든다.
// 지원: 제목(#~####), 문단, 목록(-, 1.), 인용(>), 코드 블록(```), 구분선, `코드`, **굵게**, *기울임*, [링크](url)

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHTML = (s) => String(s).replace(/[&<>"']/g, (c) => ENTITIES[c]);

const SAFE_URL = /^(https?:\/\/|\/(?!\/)|#)/i;

function inline(text) {
  const codes = [];
  let s = text.replace(/\u0000/g, '').replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = escapeHTML(s);
  const emphasis = (value) => value
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  const links = [];
  s = s.replace(/\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g, (_, label, url) => {
    const href = url.replace(/&amp;/g, '&');
    if (!SAFE_URL.test(href) || /[\\\u0000]/.test(href)) return label;
    const external = /^https?:/i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
    // 링크 속성에 강조·코드 치환이 다시 적용되지 않게 보관한다.
    const link = `<a href="${escapeHTML(href)}"${external}>${emphasis(label)}</a>`;
    return `\u0000L${links.push(link) - 1}\u0000`;
  });
  s = emphasis(s);
  s = s.replace(/\u0000L(\d+)\u0000/g, (_, i) => links[Number(i)]);
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${escapeHTML(codes[Number(i)])}</code>`);
}

const BLOCK_START = /^(```|#{1,4}\s|>|\s*[-*+]\s+|\s*\d+[.)]\s+)/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;

/** Markdown → HTML. 문서의 h1은 페이지 제목이므로 #은 h2부터 쓴다. */
export function md(src) {
  const lines = String(src).replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0;
  const take = (re) => {
    const buf = [];
    while (i < lines.length && re.test(lines[i])) buf.push(lines[i++].replace(re, ''));
    return buf;
  };
  while (i < lines.length) {
    const line = lines[i];
    let m;
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim();
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) buf.push(lines[i++]);
      i++;
      const label = lang ? ` data-lang="${escapeHTML(lang)}"` : '';
      out.push(`<pre${label}><code>${escapeHTML(buf.join('\n'))}</code></pre>`);
    } else if ((m = /^(#{1,4})\s+(.*)$/.exec(line))) {
      const level = m[1].length + 1;
      out.push(`<h${level}>${inline(m[2])}</h${level}>`);
      i++;
    } else if (RULE.test(line)) {
      out.push('<hr>');
      i++;
    } else if (line.startsWith('>')) {
      out.push(`<blockquote>${md(take(/^>\s?/).join('\n'))}</blockquote>`);
    } else if (/^\s*[-*+]\s+/.test(line)) {
      out.push(`<ul>${take(/^\s*[-*+]\s+/).map((t) => `<li>${inline(t)}</li>`).join('')}</ul>`);
    } else if (/^\s*\d+[.)]\s+/.test(line)) {
      out.push(`<ol>${take(/^\s*\d+[.)]\s+/).map((t) => `<li>${inline(t)}</li>`).join('')}</ol>`);
    } else if (!line.trim()) {
      i++;
    } else {
      const buf = [lines[i++]];
      while (i < lines.length && lines[i].trim() && !BLOCK_START.test(lines[i]) && !RULE.test(lines[i])) buf.push(lines[i++]);
      out.push(`<p>${inline(buf.join(' '))}</p>`);
    }
  }
  return out.join('\n');
}

/** 목록 미리보기용: Markdown 기호를 걷어낸 한 줄 */
export function plain(src, max = 140) {
  const s = String(src)
    .replace(/```[\s\S]*?(```|$)/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(#{1,6}|>|[-*+]|\d+[.)])\s+/gm, '')
    .replace(/[*_]{1,2}([^*_]+)[*_]{1,2}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return s.length > max ? `${s.slice(0, max).trimEnd()}…` : s;
}

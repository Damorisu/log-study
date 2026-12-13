// 화면 조각과 공통 도우미.
import { escapeHTML } from './md.js';
import { GEOM } from './logo.js';

// ── 안전한 템플릿: 끼워 넣는 값은 모두 이스케이프한다. raw()로 감싼 것만 그대로 둔다.
const RAW = Symbol('raw');
export const raw = (s) => ({ [RAW]: String(s) });
const render = (v) => {
  if (v == null || v === false) return '';
  if (Array.isArray(v)) return v.map(render).join('');
  if (typeof v === 'object' && RAW in v) return v[RAW];
  return escapeHTML(v);
};
export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => { out += render(v) + strings[i + 1]; });
  return raw(out);
}
export const toString = (t) => render(t);

// ── 상태 기호: 로고의 조각을 그대로 쓴다.
//    진행 중 = 점(▲, 깜박이는 커서) / 해결 = g의 꼬리(체크) / 막힘 = 사선으로 갈린 o
export const STATUS = {
  doing: { label: '진행 중', glyph: 'dot' },
  solved: { label: '해결', glyph: 'tail' },
  stuck: { label: '막힘', glyph: 'slash' },
};
const GLYPHS = {
  dot: `<svg viewBox="17.6 29.8 8.4 8.4" aria-hidden="true"><path d="${GEOM.dot}"/></svg>`,
  tail: `<svg viewBox="58.6 32.2 19.9 11.6" aria-hidden="true"><path d="${GEOM.gTail}"/></svg>`,
  // 작은 크기에서도 사선이 보이도록 틈을 로고(0.6)보다 넓힌다(2.0).
  slash: `<svg viewBox="37.3 17.3 20.4 20.4" aria-hidden="true"><path d="M40.113 33.473 A9.5 9.5 0 0 1 53.473 20.113 Z"/><path d="M54.887 21.527 A9.5 9.5 0 0 1 41.527 34.887 Z"/></svg>`,
};
export const glyph = (status) => raw(`<span class="glyph glyph-${escapeHTML(status)}">${GLYPHS[STATUS[status]?.glyph ?? 'dot']}</span>`);
export const statusTag = (status) =>
  html`<span class="status status-${status}">${glyph(status)}<span>${STATUS[status]?.label ?? status}</span></span>`;

export const CATEGORY = {
  algorithm: '알고리즘',
  implementation: '구현',
  math: '수학',
  ai: 'AI',
  web: '웹',
  systems: '시스템',
  security: '보안',
  data: '데이터',
  etc: '기타',
};
export const categoryName = (c) => CATEGORY[c] ?? c;

export const TIERS = [
  ['bit', 'Bit', 'b'],
  ['byte', 'Byte', 'B'],
  ['kilo', 'Kilo', 'KB'],
  ['mega', 'Mega', 'MB'],
  ['giga', 'Giga', 'GB'],
  ['tera', 'Tera', 'TB'],
];
export const STEPS = ['V', 'IV', 'III', 'II', 'I'];

const hexagon = (r) =>
  [[0, -r], [0.866 * r, -r / 2], [0.866 * r, r / 2], [0, r], [-0.866 * r, r / 2], [-0.866 * r, -r / 2]].map(
    ([x, y]) => `${+(18 + x).toFixed(2)} ${+(15 + y).toFixed(2)}`
  );

const wings = (count) => {
  const left = Array.from({ length: count }, (_, k) => {
    const y = 11 + k * 3.4, len = 7.5 - k * 1.6;
    return `M9.6 ${y}L${+(9.6 - len).toFixed(2)} ${+(y - 2.2 + k * 0.6).toFixed(2)}L${+(11.2 - len).toFixed(2)} ${+(y + 1.4).toFixed(2)}Z`;
  }).join('');
  return `<path class="e-wing" d="${left}"/><path class="e-wing" d="${left}" transform="matrix(-1 0 0 1 36 0)"/>`;
};

const emblem = (tier, unit) => {
  const outer = hexagon(9.6), two = unit.length > 1;
  return [
    tier === 5 && '<circle class="e-halo" cx="18" cy="15" r="14"/>',
    tier === 2 && '<path class="e-wing" d="M7.4 12.6h-2.6v4.8h2.6zM28.6 12.6h2.6v4.8h-2.6z"/>',
    tier >= 3 && wings(tier - 2),
    `<polygon class="e-base" points="${outer.join(' ')}"/>`,
    `<polygon class="e-shade" points="18 15 ${outer.slice(1, 4).join(' ')}"/>`,
    tier >= 2 && `<polygon class="e-gloss" points="18 15 ${outer[5]} ${outer[0]} ${outer[1]}"/>`,
    tier >= 1 && `<polygon class="e-ring" points="${hexagon(7.4).join(' ')}"/>`,
    tier >= 4 && '<path class="e-crown" d="M13.6 5.6 13 1.6l2.6 1.9L18 .4l2.4 3.1L23 1.6l-.6 4z"/>',
    tier === 5 && '<path class="e-star" d="M31.6 3.4l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7zM4.2 22.6l.5 1.1 1.1.5-1.1.5-.5 1.1-.5-1.1-1.1-.5 1.1-.5z"/>',
    `<text class="e-text" x="18" y="${two ? 17.7 : 18.4}" font-size="${two ? 7.6 : 9.6}">${unit}</text>`,
  ]
    .filter(Boolean)
    .join('');
};

const EMBLEMS = TIERS.map(
  ([key, , unit], tier) => `<svg class="tier-emblem tier-${key}" viewBox="0 0 36 30" aria-hidden="true">${emblem(tier, unit)}</svg>`
);

export const tierEmblem = (tier) => raw(EMBLEMS[tier]);

export const difficulty = (level) => {
  const index = Math.min(Math.max(Math.round(level) || 1, 1), 30) - 1;
  const tier = Math.floor(index / 5), [key, name] = TIERS[tier];
  const step = STEPS[index % 5], filled = (index % 5) + 1;
  return html`<span class="diff tier-${key}" role="img" aria-label="난이도 ${name} ${step}">${tierEmblem(tier)}${
    [1, 2, 3, 4, 5].map((i) => raw(`<i${i <= filled ? ' class="on"' : ''}></i>`))
  }<b class="diff-name">${name} ${step}</b></span>`;
};

const dateFmt = new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
const shortFmt = new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric' });
export const date = (iso) => dateFmt.format(new Date(iso));
export const shortDate = (iso) => shortFmt.format(new Date(iso));
export const time = (iso, fmt = date) => html`<time datetime="${iso}">${fmt(iso)}</time>`;

/** 학년(기수를 받기 전) 또는 기수. 서버가 {kind, value, label}로 준다. */
export const standing = (s) => html`<span class="standing standing-${s.kind}">${s.label}</span>`;

/** 글쓴이: 학년·기수와 이름. 링크 안에 들어갈 때는 link: false (링크 중첩 금지) */
export const byline = (login, name, s, { link = true } = {}) => link
  ? html`<a class="byline" href="/members/${login}">${standing(s)} ${name}</a>`
  : html`<span class="byline">${standing(s)} ${name}</span>`;

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// 기존 데이터도 렌더링 시 URL 프로토콜을 확인한다.
export function safeProfileURL(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
}

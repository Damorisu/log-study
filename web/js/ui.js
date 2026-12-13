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
  ['bronze', '브론즈'],
  ['silver', '실버'],
  ['gold', '골드'],
  ['platinum', '플래티넘'],
  ['diamond', '다이아몬드'],
  ['ruby', '루비'],
];
export const STEPS = ['V', 'IV', 'III', 'II', 'I'];

export const difficulty = (level) => {
  const index = Math.min(Math.max(Math.round(level) || 1, 1), 30) - 1;
  const [key, name] = TIERS[Math.floor(index / 5)];
  const step = STEPS[index % 5], filled = (index % 5) + 1;
  return html`<span class="diff tier-${key}" role="img" aria-label="난이도 ${name} ${step}">${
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

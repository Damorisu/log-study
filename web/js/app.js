// 라우터: History API로 주소를 바꾸고, View Transitions로 화면을 45° 사선으로 넘긴다.
import { toString, prefersReducedMotion } from './ui.js';
import { views } from './views.js';

const ROUTES = [
  [/^\/$/, views.home],
  [/^\/notices\/?$/, views.notices],
  [/^\/notices\/(?<id>\d+)$/, views.notice],
  [/^\/challenges\/?$/, views.challenges],
  [/^\/challenges\/(?<id>\d+)$/, views.challenge],
  [/^\/logs\/?$/, views.logs],
  [/^\/logs\/(?<id>\d+)$/, views.log],
];

const main = document.getElementById('view');
const cursor = document.querySelector('.nav-cursor');
let state = { token: 0, cleanup: null };

function match(pathname) {
  for (const [re, view] of ROUTES) {
    const m = re.exec(pathname);
    if (m) return { view, params: m.groups ?? {} };
  }
  return { view: views.notFound, params: {} };
}

/** 메뉴의 현재 위치에 로고의 점(▲)을 옮겨 둔다. 전환 중에는 이름 붙은 요소라 미끄러지듯 움직인다. */
function markNav(section) {
  const links = document.querySelectorAll('.nav a[data-nav]');
  let active = null;
  for (const a of links) {
    const on = a.dataset.nav === section;
    if (on) {
      a.setAttribute('aria-current', 'page');
      active = a;
    } else a.removeAttribute('aria-current');
  }
  if (active) active.append(cursor);
  cursor.hidden = !active;
}

async function route(href, { scroll = true, focus = false } = {}) {
  const token = ++state.token;
  const url = new URL(href, location.origin);
  const { view, params } = match(url.pathname);
  main.setAttribute('aria-busy', 'true');

  let shown = view, data;
  try {
    data = await view.load(params, url.searchParams);
  } catch (e) {
    shown = views.failure;
    data = e;
  }
  if (token !== state.token) return; // 더 최근 이동이 있다

  const swap = () => {
    if (token !== state.token) return;
    state.cleanup?.();
    state.cleanup = null;
    markNav(shown.section ?? view.section);
    main.innerHTML = toString(shown.render(data));
    const title = shown.title(data);
    document.title = title === '.log 스터디' ? title : `${title} | .log 스터디`;
    if (scroll) window.scrollTo(0, 0);
    state.cleanup = shown.mount?.(main, data) ?? null;
  };

  const animate = document.startViewTransition && !prefersReducedMotion() && state.rendered;
  if (animate) await document.startViewTransition(swap).updateCallbackDone;
  else swap();
  if (token !== state.token) return;
  state.rendered = true;
  main.removeAttribute('aria-busy');
  if (focus) main.focus({ preventScroll: true });
}

function navigate(href) {
  history.pushState({}, '', href);
  return route(href, { focus: true });
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if ((a.target && a.target !== '_self') || a.hasAttribute('download')) return;
  const url = new URL(a.href);
  if (url.origin !== location.origin || /^\/(api|assets|css|js)\//.test(url.pathname)) return;
  if (url.hash && url.pathname === location.pathname && url.search === location.search) return;
  e.preventDefault();
  if (url.href !== location.href) navigate(url.href);
});

// 검색 폼(GET)도 새로고침 없이 이동한다.
document.addEventListener('submit', (e) => {
  const form = e.target;
  if (form.method.toLowerCase() !== 'get') return;
  const url = new URL(form.action, location.origin);
  if (url.origin !== location.origin) return;
  e.preventDefault();
  const params = new URLSearchParams();
  for (const [k, v] of new FormData(form)) if (String(v).trim()) params.set(k, String(v).trim());
  const s = params.toString();
  navigate(url.pathname + (s ? `?${s}` : ''));
});

window.addEventListener('popstate', () => route(location.href, { scroll: false }));

route(location.href);

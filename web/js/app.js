// 라우터: History API로 주소를 바꾸고, View Transitions로 화면을 45° 사선으로 넘긴다.
// 화면은 views/ 아래 기능별 파일이 routes로 내보낸다. 새 기능은 파일 하나와 아래 import 한 줄이면 된다.
import { hydrate } from './embeds.js';
import { Redirect, setNavigator } from './nav.js';
import { loadSession, onSessionChange } from './session.js';
import { html, prefersReducedMotion, standing, toString } from './ui.js';
import * as account from './views/account.js';
import * as awards from './views/awards.js';
import * as challenges from './views/challenges.js';
import { failure, notFound } from './views/common.js';
import * as home from './views/home.js';
import * as logs from './views/logs.js';
import * as notices from './views/notices.js';

const ROUTES = [home, notices, challenges, logs, awards, account].flatMap((m) => m.routes);

const main = document.getElementById('view');
const cursor = document.querySelector('.nav-cursor');
const accountSlot = document.querySelector('.account');
const state = { token: 0, cleanup: null, rendered: false };

function match(pathname) {
  for (const [re, view] of ROUTES) {
    const m = re.exec(pathname);
    if (m) return { view, params: m.groups ?? {} };
  }
  return { view: notFound, params: {} };
}

/** 메뉴의 현재 위치에 로고의 점(▲)을 옮겨 둔다. 전환 중에는 이름 붙은 요소라 미끄러지듯 움직인다. */
function markNav(section) {
  let active = null;
  for (const a of document.querySelectorAll('.nav a[data-nav]')) {
    if (a.dataset.nav === section) {
      a.setAttribute('aria-current', 'page');
      active = a;
    } else a.removeAttribute('aria-current');
  }
  if (active) active.append(cursor);
  cursor.hidden = !active;
}

/** 머리글 오른쪽: 로그인 전에는 로그인, 뒤에는 내 이름(프로필로) */
function renderAccount(me) {
  accountSlot.innerHTML = toString(me
    ? html`<a class="account-me" href="/members/${me.login_id}">${standing(me.standing)}<span class="account-name">${me.display_name}</span></a>`
    : html`<a class="account-login" href="/login">로그인</a>`);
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
    if (e instanceof Redirect) {
      if (token === state.token) navigate(e.href, { replace: true });
      return;
    }
    shown = failure;
    data = e;
  }
  if (token !== state.token) return; // 더 최근 이동이 있다

  const swap = () => {
    if (token !== state.token) return;
    state.cleanup?.();
    state.cleanup = null;
    markNav(shown.section ?? view.section);
    main.innerHTML = toString(shown.render(data));
    hydrate(main);
    const title = shown.title(data);
    document.title = title === '.log' ? '.log' : `${title} | .log`;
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

function navigate(href, { replace = false, scroll = true } = {}) {
  history[replace ? 'replaceState' : 'pushState']({}, '', href);
  return route(href, { focus: true, scroll });
}
setNavigator(navigate);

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

// 검색 폼(GET)도 새로고침 없이 이동한다. 쓰기 폼(POST)은 각 화면이 처리한다.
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

document.getElementById('year').textContent = String(new Date().getFullYear());
onSessionChange(renderAccount);
await loadSession().catch((err) => console.error('로그인 상태를 불러오지 못했습니다.', err));
route(location.href);

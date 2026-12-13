// 가입·로그인·프로필·설정
import { get, send } from '../api.js';
import { area, bindForm, choices, field, formStatus } from '../form.js';
import { Redirect, go, requireLogin } from '../nav.js';
import * as session from '../session.js';
import { categoryName, date, difficulty, glyph, html, safeProfileURL, standing } from '../ui.js';
import { logRow, pageHead } from './common.js';

const GRADES = [[1, '1학년'], [2, '2학년'], [3, '3학년']];

/** 로그인 뒤 돌아갈 곳. 같은 사이트 안의 경로만 받는다. */
const nextPath = (query) => {
  const next = query.get('next') || '';
  if (!next.startsWith('/') || /[\\\u0000-\u0020]/.test(next)) return '/';
  try {
    const url = new URL(next, location.origin);
    if (url.origin !== location.origin || url.pathname.startsWith('//') || /^\/(login|signup)\/?$/.test(url.pathname)) return '/';
    return url.pathname + url.search + url.hash;
  } catch { return '/'; }
};

const login = {
  section: null,
  title: () => '로그인',
  async load(_, query) {
    if (await session.sessionReady()) throw new Redirect(nextPath(query));
    return { next: nextPath(query) };
  },
  render: ({ next }) => html`<div class="page auth">
    ${pageHead('로그인')}
    <form class="form" method="post">
      ${field({ label: 'ID', name: 'login_id', attrs: 'required autocomplete="username" autocapitalize="none" spellcheck="false"' })}
      ${field({ label: '비밀번호', name: 'password', type: 'password', attrs: 'required autocomplete="current-password"' })}
      ${formStatus()}
      <div class="form-actions"><button class="btn" type="submit">로그인</button><a class="auth-forgot" href="/password-reset">비밀번호를 잊었나요?</a></div>
    </form>
    <p class="auth-switch">처음이면 <a href="/signup${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}">가입하기</a></p>
  </div>`,
  mount(root, { next }) {
    bindForm(root.querySelector('form'), async (d) => {
      await session.login({ login_id: d.get('login_id'), password: d.get('password') });
      go(next, { replace: true });
    });
  },
};

const signup = {
  section: null,
  title: () => '가입하기',
  async load(_, query) {
    if (await session.sessionReady()) throw new Redirect(nextPath(query));
    return { next: nextPath(query) };
  },
  render: ({ next }) => html`<div class="page auth">
    ${pageHead('가입하기')}
    <form class="form" method="post">
      ${field({ label: 'ID', name: 'login_id', hint: '영문 소문자, 숫자, _로 3~20자', attrs: 'required minlength="3" maxlength="20" pattern="[a-z0-9_]{3,20}" autocomplete="username" autocapitalize="none" spellcheck="false"' })}
      ${field({ label: '비밀번호', name: 'password', type: 'password', hint: '8자 이상', attrs: 'required minlength="8" autocomplete="new-password"' })}
      ${choices({ legend: '지금 학년', name: 'grade', options: GRADES, selected: 1 })}
      <p class="hint">3학년은 졸업하는 해 1월에 1기, 그다음 해부터 2기, 3기로 기수가 붙습니다.</p>
      ${formStatus()}
      <div class="form-actions"><button class="btn" type="submit">가입하기</button></div>
    </form>
    <p class="auth-switch">이미 계정이 있으면 <a href="/login${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}">로그인</a></p>
  </div>`,
  mount(root, { next }) {
    bindForm(root.querySelector('form'), async (d) => {
      const me = await session.signup({ login_id: d.get('login_id'), password: d.get('password'), grade: Number(d.get('grade')) });
      go(next === '/' ? `/members/${me.login_id}` : next, { replace: true });
    });
  },
};

const profile = {
  section: null,
  title: (p) => p.display_name,
  load: ({ login }) => get(`/members/${encodeURIComponent(login)}`, { fresh: true }),
  render: (p) => html`<div class="page">
    <header class="profile-head">
      <div class="profile-id">
        <p class="profile-standing">${standing(p.standing)}</p>
        <h1>${p.display_name}</h1>
        <p class="profile-login">@${p.login_id}</p>
      </div>
      ${p.is_me ? html`<div class="page-actions"><a class="btn" href="/settings">프로필 고치기</a></div>` : ''}
    </header>
    ${p.bio ? html`<p class="profile-bio">${p.bio}</p>` : ''}
    ${p.github || p.website ? html`<ul class="profile-links">
      ${p.github ? html`<li><a href="${safeProfileURL(p.github)}" target="_blank" rel="noopener noreferrer">GitHub</a></li>` : ''}
      ${p.website ? html`<li><a href="${safeProfileURL(p.website)}" target="_blank" rel="noopener noreferrer">웹사이트</a></li>` : ''}
    </ul>` : ''}
    ${p.awards.length ? html`<ul class="profile-awards" aria-label="수상">${p.awards.map((a) => html`<li>
      <time datetime="${a.awarded_on}">${a.awarded_on.slice(0, 7).replace('-', '.')}</time><strong>${a.title}</strong><span>${a.event}</span>
    </li>`)}</ul>` : ''}
    <div class="split profile-body">
      <div class="profile-col">
        ${p.authored.length || p.is_me ? html`<section aria-labelledby="authored-h">
          <header class="section-head row"><h2 id="authored-h">낸 챌린지 <span class="count">${p.authored.length}</span></h2></header>
          ${p.authored.length ? html`<ul class="joined-list">${p.authored.map((c) => html`<li><a href="/challenges/${c.id}">
            <span class="joined-mark joined-own" aria-hidden="true"></span>
            <span class="joined-title">${c.title}</span>
            <span class="joined-meta">${categoryName(c.category)} ${difficulty(c.difficulty)} <span>도전 ${c.participant_count}명</span><span>해결 ${c.solved_count}명</span></span>
          </a></li>`)}</ul>` : html`<p class="empty">아직 없습니다. <a href="/challenges/new">첫 챌린지를 내 보세요.</a></p>`}
        </section>` : ''}
        <section aria-labelledby="joined-h">
          <header class="section-head row"><h2 id="joined-h">도전 중인 챌린지 <span class="count">${p.challenges.length}</span></h2></header>
          ${p.challenges.length ? html`<ul class="joined-list">${p.challenges.map((c) => html`<li><a href="/challenges/${c.id}">
            <span class="joined-mark">${c.solved ? glyph('solved') : glyph('doing')}</span>
            <span class="joined-title">${c.title}</span>
            <span class="joined-meta">${categoryName(c.category)} ${difficulty(c.difficulty)} <span>로그 ${c.my_logs}</span></span>
          </a></li>`)}</ul>` : html`<p class="empty">${p.is_me ? html`아직 없습니다. <a href="/challenges">챌린지를 골라 도전해 보세요.</a>` : '아직 없습니다.'}</p>`}
        </section>
      </div>
      <section aria-labelledby="logs-h">
        <header class="section-head row"><h2 id="logs-h">남긴 풀이 로그</h2></header>
        ${p.logs.length ? html`<ul class="log-list">${p.logs.map(logRow)}</ul>` : html`<p class="empty">아직 없습니다.</p>`}
      </section>
    </div>
    <p class="profile-since">${date(p.created_at)} 가입</p>
  </div>`,
};

const settings = {
  section: null,
  title: () => '프로필 고치기',
  load: requireLogin,
  render: (me) => html`<div class="page narrow">
    ${pageHead('프로필 고치기')}
    <form class="form" method="post" data-form="profile">
      ${field({ label: '이름', name: 'display_name', value: me.display_name, attrs: 'required maxlength="30"' })}
      ${me.standing.kind === 'grade' ? choices({ legend: '지금 학년', name: 'grade', options: GRADES, selected: me.standing.value }) : ''}
      ${me.standing.kind === 'cohort' ? html`<p class="hint">${me.standing.label}입니다. 기수를 받은 뒤에는 학년을 바꿀 수 없습니다.</p>` : ''}
      ${area({ label: '소개', name: 'bio', value: me.bio, rows: 3, attrs: 'maxlength="500"' })}
      ${field({ label: 'GitHub 주소', name: 'github', type: 'url', value: me.github, attrs: 'placeholder="https://github.com/…"' })}
      ${field({ label: '웹사이트 주소', name: 'website', type: 'url', value: me.website, attrs: 'placeholder="https://…"' })}
      ${formStatus()}
      <div class="form-actions"><button class="btn" type="submit">저장</button></div>
    </form>

    <h2 class="form-section">비밀번호 바꾸기</h2>
    <form class="form" method="post" data-form="password">
      ${field({ label: '지금 비밀번호', name: 'current', type: 'password', attrs: 'required autocomplete="current-password"' })}
      ${field({ label: '새 비밀번호', name: 'new', type: 'password', hint: '8자 이상', attrs: 'required minlength="8" autocomplete="new-password"' })}
      ${formStatus()}
      <div class="form-actions"><button class="btn" type="submit">비밀번호 바꾸기</button></div>
    </form>
  </div>`,
  mount(root, me) {
    bindForm(root.querySelector('[data-form="profile"]'), async (d) => {
      const body = { display_name: d.get('display_name'), bio: d.get('bio'), github: d.get('github'), website: d.get('website') };
      if (d.get('grade')) body.grade = Number(d.get('grade'));
      await send('PATCH', '/me', body);
      await session.loadSession();
      go(`/members/${me.login_id}`, { replace: true });
    });
    const pwForm = root.querySelector('[data-form="password"]');
    bindForm(pwForm, async (d) => {
      await send('PUT', '/me/password', { current: d.get('current'), new: d.get('new') });
      pwForm.reset();
      pwForm.querySelector('.form-status').textContent = '비밀번호를 바꿨습니다.';
    });
  },
};

export const routes = [
  [/^\/login$/, login],
  [/^\/signup$/, signup],
  [/^\/settings$/, settings],
  [/^\/members\/(?<login>[a-z0-9_]{3,20})$/, profile],
];

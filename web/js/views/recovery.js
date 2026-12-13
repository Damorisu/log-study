import { get, send } from '../api.js';
import { area, bindConfirm, bindForm, field, formStatus } from '../form.js';
import { Redirect, go, requireLogin } from '../nav.js';
import * as session from '../session.js';
import { byline, html, time } from '../ui.js';
import { pageHead } from './common.js';

const KEY = 'log-study:password-reset';

function savedToken() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function saveToken(token) {
  try {
    if (token) localStorage.setItem(KEY, token);
    else localStorage.removeItem(KEY);
  } catch {
    if (token) throw new Error('이 브라우저에 복구 요청을 저장할 수 없습니다. 사이트 저장소를 허용한 뒤 다시 요청하세요.');
  }
}

const whenFmt = new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const when = (iso) => time(iso, (v) => whenFmt.format(new Date(v)));

const STATUS = {
  pending: '운영진 확인을 기다리는 중',
  approved: '승인됨',
  rejected: '거절됨',
  expired: '기한 지남',
  done: '새 비밀번호 설정 완료',
  canceled: '취소됨',
};

const requestForm = () => html`<p class="reset-lead">비밀번호는 암호화해 저장하므로 운영진도 원래 비밀번호를 볼 수 없습니다. 운영진이 본인임을 확인해 승인하면 이 기기에서 새 비밀번호를 정합니다.</p>
  <form class="form" method="post" data-form="request">
    ${field({ label: 'ID', name: 'login_id', attrs: 'required autocomplete="username" autocapitalize="none" spellcheck="false"' })}
    ${area({ label: '운영진에게 남길 말', name: 'note', rows: 2, hint: '이름이나 디스코드 닉네임처럼 운영진이 본인인지 알아볼 수 있는 정보를 적어 주세요.', attrs: 'maxlength="200"' })}
    ${formStatus()}
    <div class="form-actions"><button class="btn" type="submit">요청 보내기</button></div>
  </form>
  <p class="auth-switch">비밀번호가 생각나면 <a href="/login">로그인</a></p>`;

const ticketView = (t) => {
  if (t.status === 'approved') {
    return html`<p class="reset-state is-approved">@${t.login_id} · ${STATUS.approved}</p>
      <p class="reset-lead">${when(t.expires_at)}까지 새 비밀번호를 정하세요. 정하면 다른 기기의 로그인은 모두 풀립니다.</p>
      <form class="form" method="post" data-form="complete">
        <input type="text" name="username" value="${t.login_id}" autocomplete="username" hidden>
        ${field({ label: '새 비밀번호', name: 'password', type: 'password', hint: '8자 이상', attrs: 'required minlength="8" autocomplete="new-password"' })}
        ${field({ label: '새 비밀번호 확인', name: 'confirm', type: 'password', attrs: 'required minlength="8" autocomplete="new-password"' })}
        ${formStatus()}
        <div class="form-actions"><button class="btn" type="submit">새 비밀번호로 로그인</button></div>
      </form>`;
  }
  if (t.status === 'pending') {
    return html`<p class="reset-state">@${t.login_id} · ${STATUS.pending}</p>
      <p class="reset-lead">운영진에게 아래 확인 코드를 알려 주세요. 운영진은 화면에 뜬 코드와 같을 때만 승인합니다.</p>
      <p class="reset-code" aria-label="확인 코드 ${t.code.split('').join(' ')}">${t.code}</p>
      <p class="hint reset-wait">${when(t.expires_at)}까지 기다립니다.</p>
      <div class="form-actions">
        <button class="btn" type="button" data-refresh>승인됐는지 확인</button>
        <button class="btn btn-ghost" type="button" data-restart>처음부터 다시</button>
      </div>`;
  }
  return html`<p class="reset-state">@${t.login_id} · ${STATUS[t.status] ?? t.status}</p>
    <p class="reset-lead">${t.status === 'done' ? '새 비밀번호로 로그인하세요.' : '필요하면 다시 요청하세요.'}</p>
    <div class="form-actions">
      ${t.status === 'done' ? html`<a class="btn" href="/login">로그인</a>` : ''}
      <button class="btn ${t.status === 'done' ? 'btn-ghost' : ''}" type="button" data-restart>다시 요청하기</button>
    </div>`;
};

const request = {
  section: null,
  title: () => '비밀번호 찾기',
  async load() {
    if (await session.sessionReady()) throw new Redirect('/settings');
    const token = savedToken();
    if (!token) return null;
    try {
      return await send('POST', '/auth/password-resets/status', { token });
    } catch (err) {
      if (err.status !== 404) throw err;
      saveToken(null);
      return null;
    }
  },
  render: (ticket) => html`<div class="page auth">
    ${pageHead('비밀번호 찾기')}
    ${ticket ? ticketView(ticket) : requestForm()}
  </div>`,
  mount(root, ticket) {
    const reload = () => go('/password-reset', { replace: true, scroll: false });
    const requestEl = root.querySelector('[data-form="request"]');
    if (requestEl) bindForm(requestEl, async (d) => {
      saveToken('storage-check');
      saveToken(null);
      const { token } = await send('POST', '/auth/password-resets', { login_id: d.get('login_id'), note: d.get('note') });
      saveToken(token);
      reload();
    });
    const completeEl = root.querySelector('[data-form="complete"]');
    if (completeEl) bindForm(completeEl, async (d) => {
      if (d.get('password') !== d.get('confirm')) throw new Error('두 비밀번호가 다릅니다.');
      await send('POST', '/auth/password-resets/complete', { token: savedToken(), password: d.get('password') });
      saveToken(null);
      await session.loadSession();
      go(`/members/${ticket.login_id}`, { replace: true });
    });
    root.querySelector('[data-refresh]')?.addEventListener('click', (e) => {
      e.currentTarget.disabled = true;
      reload();
    });
    root.querySelector('[data-restart]')?.addEventListener('click', () => {
      saveToken(null);
      reload();
    });
  },
};

const isOpen = (r) => r.status === 'pending';

const admin = {
  section: null,
  title: () => '비밀번호 찾기 요청',
  async load() {
    await requireLogin();
    if (session.viewer().role !== 'admin') throw new Redirect('/');
    return get('/admin/password-resets', { fresh: true });
  },
  render: (rows) => {
    const open = rows.filter(isOpen);
    const past = rows.filter((r) => !isOpen(r));
    return html`<div class="page narrow">
      ${pageHead('비밀번호 찾기 요청')}
      <p class="reset-lead">요청한 사람에게 확인 코드를 직접 물어보고, 아래 코드와 같을 때만 승인하세요. 승인하면 요청한 기기에서 24시간 안에 새 비밀번호를 정할 수 있습니다.</p>
      ${open.length
        ? html`<ul class="reset-list">${open.map((r) => html`<li class="reset-row">
            <div class="reset-who">
              ${byline(r.login_id, r.display_name, r.standing)}
              <span class="reset-login">@${r.login_id}</span>
            </div>
            <p class="reset-code" aria-label="확인 코드 ${r.code.split('').join(' ')}">${r.code}</p>
            ${r.note ? html`<p class="reset-note">${r.note}</p>` : ''}
            <p class="hint">${when(r.created_at)} 요청 · ${when(r.expires_at)}까지</p>
            <div class="form-actions">
              <button class="btn btn-small" type="button" data-approve="${r.id}" data-code="${r.code}">승인</button>
              <button class="btn btn-small btn-ghost" type="button" data-reject="${r.id}">거절</button>
            </div>
          </li>`)}</ul>`
        : html`<p class="empty">기다리는 요청이 없습니다.</p>`}
      ${past.length ? html`<h2 class="form-section">지난 요청</h2>
        <ul class="reset-history">${past.map((r) => html`<li>
          <span>@${r.login_id}</span>
          <span class="reset-status reset-${r.status}">${STATUS[r.status] ?? r.status}</span>
          <span class="hint">${when(r.decided_at ?? r.created_at)}${r.decided_by ? ` · ${r.decided_by}` : ''}</span>
        </li>`)}</ul>` : ''}
    </div>`;
  },
  mount(root) {
    const decide = (id, decision) => async () => {
      await send('POST', `/admin/password-resets/${id}/${decision}`);
      await session.loadSession();
      go('/admin/password-resets', { replace: true, scroll: false });
    };
    for (const button of root.querySelectorAll('[data-approve]')) {
      bindConfirm(button, `확인 코드 ${button.dataset.code}를 본인에게 확인했나요?`, decide(button.dataset.approve, 'approve'), '승인');
    }
    for (const button of root.querySelectorAll('[data-reject]')) {
      bindConfirm(button, '이 요청을 거절할까요?', decide(button.dataset.reject, 'reject'), '거절');
    }
  },
};

export const routes = [
  [/^\/password-reset$/, request],
  [/^\/admin\/password-resets$/, admin],
];

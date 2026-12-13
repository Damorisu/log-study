// 풀이 로그: 시도·막힘·해결을 남긴다. 쓴 사람만 고친다.
import { get, qs, send } from '../api.js';
import { area, bindConfirm, bindForm, choices, field, formStatus, mdEditor } from '../form.js';
import { icon } from '../icons.js';
import { md } from '../md.js';
import { Redirect, go, requireLogin } from '../nav.js';
import { loadSession, viewer } from '../session.js';
import { STATUS, byline, glyph, html, raw, standing, statusTag, time } from '../ui.js';
import { commentsSection, mountComments } from './comments.js';
import { lineage, logRow, pageHead } from './common.js';

const lockedPanel = (l) => html`<div class="locked-panel">
  ${icon('lock', 'locked-icon')}
  <p class="locked-title">이 챌린지를 해결하면 볼 수 있습니다.</p>
  <p class="locked-text">해결 로그를 남기면 같은 챌린지의 다른 풀이 로그가 모두 열립니다. 막힘 로그는 누구나 볼 수 있습니다.</p>
  <div class="locked-actions">
    <a class="btn" href="/challenges/${l.challenge_id}">챌린지 보기</a>
    ${viewer() ? html`<a class="btn btn-ghost" href="/logs/new?challenge=${l.challenge_id}">풀이 로그 쓰기</a>` : html`<a class="btn btn-ghost" href="/login">로그인</a>`}
  </div>
</div>`;

const collaboratorList = (l, me) => {
  const shown = l.collaborators.filter((c) => c.status === 'accepted' || l.can_edit);
  if (!shown.length) return '';
  return html`<div class="collaborators">
    <span class="collaborators-label">함께 푼 사람</span>
    ${shown.map((c) => html`<a class="collaborator" href="/members/${c.login_id}">${standing(c.standing)}${c.display_name}${c.status === 'pending' ? html`<span class="collaborator-wait">수락 대기</span>` : ''}</a>`)}
    ${me && shown.some((c) => c.login_id === me.login_id && c.status === 'accepted') ? html`<button type="button" class="link-danger" data-decline>나 빼기</button>` : ''}
  </div>`;
};

const inviteBanner = (l, me) => {
  if (!me || !l.collaborators.some((c) => c.login_id === me.login_id && c.status === 'pending')) return '';
  return html`<div class="invite-banner">
    <p><strong>${l.author}</strong>님이 이 로그에 나를 함께 푼 사람으로 추가했습니다. 수락하면 내 이름이 이 로그에 표시됩니다.</p>
    <div class="invite-actions">
      <button class="btn btn-small" type="button" data-accept>수락</button>
      <button class="btn btn-ghost btn-small" type="button" data-decline>거절</button>
    </div>
    ${formStatus()}
  </div>`;
};

const respond = (logId, method, status, after) => async (e) => {
  const button = e.currentTarget;
  button.disabled = true;
  try {
    await send(method, `/logs/${logId}/collaboration`);
    await loadSession().catch(console.error);
    after();
  } catch (err) {
    if (status) status.textContent = err.message;
    button.disabled = false;
  }
};

const list = {
  section: 'logs',
  title: () => '풀이 로그',
  async load(_, query) {
    const status = STATUS[query.get('status')] ? query.get('status') : '';
    return { status, items: await get(`/logs${qs({ status, limit: 200, order: status ? '' : 'stuck' })}`) };
  },
  render({ status, items }) {
    const tab = (key, label) => html`<a href="/logs${qs({ status: key })}"${raw(status === key ? ' aria-current="true"' : '')}>${key ? glyph(key) : ''}${label}</a>`;
    return html`<div class="page">
      ${pageHead('풀이 로그')}
      <nav class="seg seg-status" aria-label="상태">
        ${tab('', '전체')}${tab('solved', '해결')}${tab('doing', '진행 중')}${tab('stuck', '막힘')}
      </nav>
      ${items.length
        ? html`<ul class="log-list">${items.map(logRow)}</ul>`
        : html`<p class="empty">${status ? '이 상태의 로그가 없습니다.' : html`아직 로그가 없습니다. <a href="/challenges">챌린지를 골라 시작하세요.</a>`}</p>`}
    </div>`;
  },
};

const detail = {
  section: 'logs',
  title: (l) => l.title,
  load: ({ id }) => get(`/logs/${id}`, { fresh: true }),
  render(l) {
    const me = viewer();
    const family = [...l.related, l].sort((a, b) => a.created_at.localeCompare(b.created_at));
    return html`<div class="page with-side">
      <div class="main-col">
        <nav class="crumbs" aria-label="상위 경로"><a href="/logs">풀이 로그</a><a href="/challenges/${l.challenge_id}">${l.challenge_title}</a></nav>
        <article class="doc">
          <h1>${l.title}</h1>
          <div class="doc-meta">
            ${statusTag(l.status)}
            ${byline(l.author_login, l.author, l.standing)}
            ${time(l.created_at)}
            ${l.can_edit || l.can_delete ? html`<span class="doc-tools">${l.can_edit ? html`<a href="/logs/${l.id}/edit">고치기</a>` : ''}${l.can_delete ? html`<button type="button" class="link-danger" data-delete>지우기</button>` : ''}</span>` : ''}
          </div>
          ${collaboratorList(l, me)}
          ${inviteBanner(l, me)}
          ${l.locked ? lockedPanel(l) : html`<div class="prose">${raw(md(l.body))}</div>`}
        </article>
        ${l.locked ? '' : commentsSection('logs', l.id, l.comment_count)}
      </div>
      <aside class="side" aria-labelledby="lineage-h">
        <h2 id="lineage-h">같은 챌린지의 기록</h2>
        ${lineage(family, l.id)}
      </aside>
    </div>`;
  },
  mount(root, l) {
    const reload = () => go(`/logs/${l.id}`, { replace: true, scroll: false });
    const status = root.querySelector('.invite-banner .form-status');
    root.querySelector('[data-accept]')?.addEventListener('click', respond(l.id, 'PUT', status, reload));
    root.querySelectorAll('[data-decline]').forEach((b) => b.addEventListener('click', respond(l.id, 'DELETE', status, reload)));
    bindConfirm(root.querySelector('[data-delete]'), '이 풀이 로그를 지울까요?', async () => {
      await send('DELETE', `/logs/${l.id}`);
      go(`/challenges/${l.challenge_id}`, { replace: true });
    });
    return mountComments(root);
  },
};

const TEMPLATE = '## 시도한 것\n\n\n## 막힌 곳\n\n\n## 다음에 할 것\n\n';

const form = (l) => html`<form class="form" method="post">
  ${choices({ legend: '상태', name: 'status', options: Object.entries(STATUS).map(([k, v]) => [k, html`${glyph(k)}${v.label}`]), selected: l?.status ?? 'doing' })}
  ${field({ label: '제목', name: 'title', value: l?.title ?? '', attrs: 'required maxlength="120"' })}
  ${area({ label: '함께 푼 사람', name: 'collaborators', value: l?.collaborators.map((c) => c.login_id).join(', ') ?? '', rows: 1, hint: '함께 푼 회원의 ID를 쉼표로 나눠 적으세요. 상대가 수락하면 이 로그에 표시됩니다.', attrs: 'autocomplete="off" spellcheck="false"' })}
  ${mdEditor({ label: '본문', name: 'body', value: l?.body ?? TEMPLATE, rows: 22 })}
  ${formStatus()}
  <div class="form-actions"><button class="btn" type="submit">${l ? '고친 내용 저장' : '로그 남기기'}</button></div>
</form>`;

const read = (d) => ({
  title: d.get('title'),
  status: d.get('status'),
  body: d.get('body'),
  collaborators: String(d.get('collaborators') ?? '').split(/[\s,]+/).filter(Boolean),
});

const invites = {
  section: null,
  title: () => '함께 푼 기록 요청',
  load: async () => { await requireLogin(); return get('/collaborations', { fresh: true }); },
  render: (items) => html`<div class="page narrow">
    ${pageHead('함께 푼 기록 요청')}
    <p class="lead invites-lead">다른 회원이 풀이 로그에 나를 함께 푼 사람으로 추가했습니다. 수락하면 그 로그에 내 이름이 표시되고, 해결 로그라면 나도 그 챌린지를 해결한 것으로 칩니다.</p>
    ${items.length
      ? html`<ul class="invite-list">${items.map((i) => html`<li class="invite-row" data-log="${i.log_id}">
        <div class="invite-main">
          <a class="invite-title" href="/logs/${i.log_id}">${statusTag(i.status)}<span>${i.log_title}</span></a>
          <span class="invite-meta">${i.challenge_title} <span class="sep"></span>${byline(i.author_login, i.author, i.standing, { link: false })} <span class="sep"></span>${time(i.invited_at)}</span>
        </div>
        <div class="invite-actions">
          <button class="btn btn-small" type="button" data-accept>수락</button>
          <button class="btn btn-ghost btn-small" type="button" data-decline>거절</button>
        </div>
        ${formStatus()}
      </li>`)}</ul>`
      : html`<p class="empty">받은 요청이 없습니다.</p>`}
  </div>`,
  mount(root) {
    const reload = () => go('/collaborations', { replace: true, scroll: false });
    for (const row of root.querySelectorAll('.invite-row')) {
      const id = Number(row.dataset.log);
      const status = row.querySelector('.form-status');
      row.querySelector('[data-accept]').addEventListener('click', respond(id, 'PUT', status, reload));
      row.querySelector('[data-decline]').addEventListener('click', respond(id, 'DELETE', status, reload));
    }
  },
};

const create = {
  section: 'logs',
  title: () => '풀이 로그 쓰기',
  async load(_, query) {
    await requireLogin();
    const id = Number(query.get('challenge'));
    if (!id) throw new Redirect('/challenges');
    return get(`/challenges/${id}`);
  },
  render: (c) => html`<div class="page narrow">
    <nav class="crumbs" aria-label="상위 경로"><a href="/challenges/${c.id}">${c.title}</a></nav>
    ${pageHead('풀이 로그 쓰기')}
    ${form(null)}
  </div>`,
  mount(root, c) {
    bindForm(root.querySelector('form'), async (d) => {
      const { id } = await send('POST', '/logs', { challenge_id: c.id, ...read(d) });
      go(`/logs/${id}`, { replace: true });
    });
  },
};

const edit = {
  section: 'logs',
  title: () => '풀이 로그 고치기',
  load: async ({ id }) => { await requireLogin(); return get(`/logs/${id}`, { fresh: true }); },
  render: (l) => html`<div class="page narrow">
    <nav class="crumbs" aria-label="상위 경로"><a href="/challenges/${l.challenge_id}">${l.challenge_title}</a></nav>
    ${pageHead('풀이 로그 고치기')}
    ${l.can_edit ? form(l) : html`<p class="empty">쓴 사람만 고칠 수 있습니다.</p>`}
  </div>`,
  mount(root, l) {
    const f = root.querySelector('form');
    if (f) bindForm(f, async (d) => {
      await send('PUT', `/logs/${l.id}`, read(d));
      go(`/logs/${l.id}`, { replace: true });
    });
  },
};

export const routes = [
  [/^\/collaborations\/?$/, invites],
  [/^\/logs\/?$/, list],
  [/^\/logs\/new$/, create],
  [/^\/logs\/(?<id>\d+)$/, detail],
  [/^\/logs\/(?<id>\d+)\/edit$/, edit],
];

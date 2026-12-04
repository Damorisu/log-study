// 풀이 로그: 시도·막힘·해결을 남긴다. 쓴 사람만 고친다.
import { get, qs, send } from '../api.js';
import { bindConfirm, bindForm, choices, field, formStatus, mdEditor } from '../form.js';
import { md } from '../md.js';
import { Redirect, go, requireLogin } from '../nav.js';
import { STATUS, byline, glyph, html, raw, statusTag, time } from '../ui.js';
import { commentsSection, mountComments } from './comments.js';
import { lineage, logRow, pageHead } from './common.js';

const list = {
  section: 'logs',
  title: () => '풀이 로그',
  async load(_, query) {
    const status = STATUS[query.get('status')] ? query.get('status') : '';
    return { status, items: await get(`/logs${qs({ status, limit: 200 })}`) };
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
          <div class="prose">${raw(md(l.body))}</div>
        </article>
        ${commentsSection('logs', l.id, l.comment_count)}
      </div>
      <aside class="side" aria-labelledby="lineage-h">
        <h2 id="lineage-h">같은 챌린지의 기록</h2>
        ${lineage(family, l.id)}
      </aside>
    </div>`;
  },
  mount(root, l) {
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
  ${mdEditor({ label: '본문', name: 'body', value: l?.body ?? TEMPLATE, rows: 22 })}
  ${formStatus()}
  <div class="form-actions"><button class="btn" type="submit">${l ? '고친 내용 저장' : '로그 남기기'}</button></div>
</form>`;

const read = (d) => ({ title: d.get('title'), status: d.get('status'), body: d.get('body') });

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
  [/^\/logs\/?$/, list],
  [/^\/logs\/new$/, create],
  [/^\/logs\/(?<id>\d+)$/, detail],
  [/^\/logs\/(?<id>\d+)\/edit$/, edit],
];

// 공지: 누구나 읽고, 운영진이 쓴다.
import { get, send } from '../api.js';
import { bindConfirm, bindForm, field, formStatus, mdEditor } from '../form.js';
import { md } from '../md.js';
import { go, requireLogin } from '../nav.js';
import { viewer } from '../session.js';
import { glyph, html, raw, time } from '../ui.js';
import { commentsSection, mountComments } from './comments.js';
import { noticeItem, pageHead } from './common.js';

const isAdmin = () => viewer()?.role === 'admin';

const list = {
  section: 'notices',
  title: () => '공지',
  load: () => get('/notices'),
  render: (items) => html`<div class="page">
    ${pageHead('공지', isAdmin() ? html`<a class="btn" href="/notices/new">공지 쓰기</a>` : '')}
    ${items.length ? html`<ul class="notice-list">${items.map(noticeItem)}</ul>` : html`<p class="empty">아직 공지가 없습니다.</p>`}
  </div>`,
};

const detail = {
  section: 'notices',
  title: (n) => n.title,
  load: ({ id }) => get(`/notices/${id}`),
  render: (n) => html`<div class="page narrow">
    <nav class="crumbs" aria-label="상위 경로"><a href="/notices">공지</a></nav>
    <article class="doc">
      <h1>${n.title}</h1>
      <div class="doc-meta">
        ${n.pinned ? html`<span class="pin">${glyph('doing')}<span>고정</span></span>` : ''}
        <a class="byline" href="/members/${n.author_login}">${n.author}</a>
        ${time(n.created_at)}
        ${n.can_edit ? html`<span class="doc-tools"><a href="/notices/${n.id}/edit">고치기</a><button type="button" class="link-danger" data-delete>지우기</button></span>` : ''}
      </div>
      <div class="prose">${raw(md(n.body))}</div>
    </article>
    ${commentsSection('notices', n.id, n.comment_count)}
  </div>`,
  mount(root, n) {
    bindConfirm(root.querySelector('[data-delete]'), '이 공지를 지울까요?', async () => {
      await send('DELETE', `/notices/${n.id}`);
      go('/notices', { replace: true });
    });
    return mountComments(root);
  },
};

const form = (n) => html`<form class="form" method="post">
  ${field({ label: '제목', name: 'title', value: n?.title ?? '', attrs: 'required maxlength="120"' })}
  <label class="check"><input type="checkbox" name="pinned"${raw(n?.pinned ? ' checked' : '')}> 목록 맨 위에 고정</label>
  ${mdEditor({ label: '본문', name: 'body', value: n?.body ?? '' })}
  ${formStatus()}
  <div class="form-actions"><button class="btn" type="submit">${n ? '고친 내용 저장' : '공지 올리기'}</button></div>
</form>`;

const read = (d) => ({ title: d.get('title'), body: d.get('body'), pinned: d.get('pinned') === 'on' });

const create = {
  section: 'notices',
  title: () => '공지 쓰기',
  load: async () => { await requireLogin(); return null; },
  render: () => html`<div class="page narrow">${pageHead('공지 쓰기')}${isAdmin() ? form(null) : html`<p class="empty">공지는 운영진만 쓸 수 있습니다.</p>`}</div>`,
  mount(root) {
    const f = root.querySelector('form');
    if (f) bindForm(f, async (d) => {
      const { id } = await send('POST', '/notices', read(d));
      go(`/notices/${id}`, { replace: true });
    });
  },
};

const edit = {
  section: 'notices',
  title: () => '공지 고치기',
  load: async ({ id }) => { await requireLogin(); return get(`/notices/${id}`, { fresh: true }); },
  render: (n) => html`<div class="page narrow">${pageHead('공지 고치기')}${n.can_edit ? form(n) : html`<p class="empty">공지는 운영진만 고칠 수 있습니다.</p>`}</div>`,
  mount(root, n) {
    const f = root.querySelector('form');
    if (f) bindForm(f, async (d) => {
      await send('PUT', `/notices/${n.id}`, read(d));
      go(`/notices/${n.id}`, { replace: true });
    });
  },
};

export const routes = [
  [/^\/notices\/?$/, list],
  [/^\/notices\/new$/, create],
  [/^\/notices\/(?<id>\d+)$/, detail],
  [/^\/notices\/(?<id>\d+)\/edit$/, edit],
];

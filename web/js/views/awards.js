import { get, send } from '../api.js';
import { area, bindConfirm, bindForm, field, formStatus } from '../form.js';
import { Redirect, go, requireLogin } from '../nav.js';
import { viewer } from '../session.js';
import { html, safeProfileURL, standing } from '../ui.js';
import { pageHead } from './common.js';

const isAdmin = () => viewer()?.role === 'admin';
const dotted = (day) => day.replaceAll('-', '.');

const members = (list) => (list.length
  ? html`<span class="award-members">${list.map((m) => html`<a href="/members/${m.login_id}">${standing(m.standing)}${m.display_name}</a>`)}</span>`
  : '');

const outbound = (a) => {
  const link = safeProfileURL(a.link);
  return link
  ? html`<a class="award-link" href="${link}" target="_blank" rel="noopener noreferrer" aria-label="${a.event} 관련 링크">↗</a>`
  : '';
};
export function awardsPanel(items) {
  const limit = 4;
  const shown = items.slice(0, limit);
  return html`<div class="awards-panel">
    <header class="awards-head">
      <h2 id="awards-h">수상</h2>
      ${isAdmin() ? html`<a class="awards-add" href="/awards/new">추가</a>` : ''}
    </header>
    ${shown.length
      ? html`<ol class="awards-list">${shown.map((a) => html`<li class="award">
          <time class="award-date" datetime="${a.awarded_on}">${dotted(a.awarded_on).slice(0, 7)}</time>
          <p class="award-title">${a.title}</p>
          <p class="award-event">${a.event}${outbound(a)}</p>
          ${a.team || a.members.length ? html`<p class="award-who">${a.team ? html`<span class="award-team">${a.team}</span>` : ''}${members(a.members)}</p>` : ''}
          ${a.can_edit ? html`<a class="award-edit" href="/awards/${a.id}/edit" aria-label="${a.title} 고치기">고치기</a>` : ''}
        </li>`)}</ol>`
      : html`<p class="awards-empty">아직 없습니다.</p>`}
    ${items.length ? html`<a class="awards-more" href="/awards">${items.length > limit ? `전체 ${items.length}건 보기` : '전체 보기'}</a>` : ''}
  </div>`;
}

const list = {
  section: null,
  title: () => '수상',
  load: () => get('/awards', { fresh: true }),
  render(items) {
    const years = byYear(items);
    return html`<div class="page">
      ${pageHead('수상', isAdmin() ? html`<a class="btn" href="/awards/new">수상 추가</a>` : '')}
      ${items.length
        ? [...years].map(([year, rows]) => html`<section class="award-year" aria-labelledby="y-${year}">
            <h2 id="y-${year}">${year}</h2>
            <ol class="award-rows">${rows.map((a) => html`<li class="award-row">
              <time datetime="${a.awarded_on}">${dotted(a.awarded_on).slice(5)}</time>
              <div>
                <p class="award-title">${a.title}<span class="award-event">${a.event}</span>${outbound(a)}</p>
                ${a.team || a.members.length ? html`<p class="award-who">${a.team ? html`<span class="award-team">${a.team}</span>` : ''}${members(a.members)}</p>` : ''}
                ${a.note ? html`<p class="award-note">${a.note}</p>` : ''}
              </div>
              ${a.can_edit ? html`<span class="doc-tools"><a href="/awards/${a.id}/edit">고치기</a><button type="button" class="link-danger" data-delete="${a.id}">지우기</button></span>` : ''}
            </li>`)}</ol>
          </section>`)
        : html`<p class="empty">아직 수상 기록이 없습니다.</p>`}
    </div>`;
  },
  mount(root) {
    for (const button of root.querySelectorAll('[data-delete]')) {
      bindConfirm(button, '이 수상 기록을 지울까요?', async () => {
        await send('DELETE', `/awards/${button.dataset.delete}`);
        go('/awards', { replace: true });
      });
    }
  },
};

function byYear(items) {
  const m = new Map();
  for (const a of items) {
    const y = a.awarded_on.slice(0, 4);
    if (!m.has(y)) m.set(y, []);
    m.get(y).push(a);
  }
  return m;
}

async function adminOnly() {
  await requireLogin();
  if (!isAdmin()) throw new Redirect('/awards');
}

const seoulDay = (offset = 0) => new Date(Date.now() + 9 * 3600_000 + offset * 86_400_000).toISOString().slice(0, 10);

const form = (a) => html`<form class="form" method="post">
  ${field({ label: '수상명', name: 'title', value: a?.title ?? '', attrs: 'required maxlength="80" placeholder="대상"' })}
  ${field({ label: '대회·행사', name: 'event', value: a?.event ?? '', attrs: 'required maxlength="120"' })}
  ${field({ label: '날짜', name: 'awarded_on', type: 'date', value: a?.awarded_on ?? seoulDay(), attrs: `required min="2000-01-01" max="${seoulDay(1)}"` })}
  ${field({ label: '받은 회원 ID', name: 'members', value: a?.members.map((m) => m.login_id).join(', ') ?? '', hint: '쉼표로 구분합니다.', attrs: 'autocomplete="off" spellcheck="false"' })}
  ${field({ label: '팀 이름', name: 'team', value: a?.team ?? '', attrs: 'maxlength="60"' })}
  ${field({ label: '링크', name: 'link', type: 'url', value: a?.link ?? '', attrs: 'maxlength="300" placeholder="https://"' })}
  ${area({ label: '메모', name: 'note', value: a?.note ?? '', rows: 3, attrs: 'maxlength="500"' })}
  ${formStatus()}
  <div class="form-actions"><button class="btn" type="submit">${a ? '고친 내용 저장' : '수상 추가'}</button></div>
</form>`;

const read = (d) => ({
  title: d.get('title'),
  event: d.get('event'),
  awarded_on: d.get('awarded_on'),
  members: d.get('members').split(/[\s,]+/).map((s) => s.replace(/^@/, '')).filter(Boolean),
  team: d.get('team'),
  link: d.get('link'),
  note: d.get('note'),
});

const create = {
  section: null,
  title: () => '수상 추가',
  load: adminOnly,
  render: () => html`<div class="page narrow">
    <nav class="crumbs" aria-label="상위 경로"><a href="/awards">수상</a></nav>
    ${pageHead('수상 추가')}
    ${form(null)}
  </div>`,
  mount(root) {
    bindForm(root.querySelector('form'), async (d) => {
      await send('POST', '/awards', read(d));
      go('/awards', { replace: true });
    });
  },
};

const edit = {
  section: null,
  title: () => '수상 고치기',
  load: async ({ id }) => { await adminOnly(); return get(`/awards/${id}`, { fresh: true }); },
  render: (a) => html`<div class="page narrow">
    <nav class="crumbs" aria-label="상위 경로"><a href="/awards">수상</a></nav>
    ${pageHead('수상 고치기')}
    ${form(a)}
  </div>`,
  mount(root, a) {
    bindForm(root.querySelector('form'), async (d) => {
      await send('PUT', `/awards/${a.id}`, read(d));
      go('/awards', { replace: true });
    });
  },
};

export const routes = [
  [/^\/awards\/?$/, list],
  [/^\/awards\/new$/, create],
  [/^\/awards\/(?<id>\d+)\/edit$/, edit],
];

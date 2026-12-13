// 챌린지: 누구나 내고, 누구나 도전을 신청한다.
import { get, qs, send } from '../api.js';
import { area, bindConfirm, bindForm, choices, field, formStatus, mdEditor, pickedLevel, tierPicker } from '../form.js';
import { md } from '../md.js';
import { go, requireLogin } from '../nav.js';
import { viewer } from '../session.js';
import { CATEGORY, TIERS, byline, categoryName, difficulty, html, raw, standing, tierEmblem } from '../ui.js';
import { commentsSection, mountComments } from './comments.js';
import { commentCount, lineage, pageHead, tally } from './common.js';

const tile = (c) => html`<li><a class="tile" href="/challenges/${c.id}">
  <span class="tile-top"><span class="tile-cat">${categoryName(c.category)}</span>${difficulty(c.difficulty)}</span>
  <span class="tile-title">${c.title}</span>
  <span class="tile-summary">${c.summary}</span>
  <span class="tile-foot"><span class="tile-counts">${tally(c)}${commentCount(c.comment_count)}</span><span class="tile-people">${c.participant_count}명 도전 중</span></span>
</a></li>`;

const list = {
  section: 'challenges',
  title: () => '챌린지',
  async load(_, query) {
    const filter = {
      category: query.get('category') || '',
      tier: query.get('tier') || '',
      q: query.get('q') || '',
    };
    return { filter, items: await get(`/challenges${qs(filter)}`) };
  },
  render({ filter, items }) {
    const link = (patch) => `/challenges${qs({ ...filter, ...patch })}`;
    const current = (on) => raw(on ? ' aria-current="true"' : '');
    const filtered = filter.category || filter.tier || filter.q;
    return html`<div class="page">
      ${pageHead('챌린지', html`<a class="btn" href="/challenges/new">챌린지 내기</a>`)}
      <div class="filters">
        <nav class="seg" aria-label="분야">
          <a href="${link({ category: '' })}"${current(!filter.category)}>전체</a>
          ${Object.entries(CATEGORY).map(([k, v]) => html`<a href="${link({ category: k })}"${current(filter.category === k)}>${v}</a>`)}
        </nav>
        <nav class="seg seg-diff" aria-label="난이도">
          <a href="${link({ tier: '' })}"${current(!filter.tier)}>모든 난이도</a>
          ${TIERS.map(([, name], i) => html`<a href="${link({ tier: i + 1 })}"${current(filter.tier === String(i + 1))}>${tierEmblem(i)}<span class="tier-name">${name}</span></a>`)}
        </nav>
        <form class="search" role="search" action="/challenges">
          ${filter.category ? html`<input type="hidden" name="category" value="${filter.category}">` : ''}
          ${filter.tier ? html`<input type="hidden" name="tier" value="${filter.tier}">` : ''}
          <label class="sr" for="challenge-q">챌린지 검색</label>
          <input id="challenge-q" name="q" type="search" value="${filter.q}" placeholder="제목이나 태그로 찾기" autocomplete="off">
          <button class="btn btn-small" type="submit">찾기</button>
        </form>
      </div>
      ${items.length
        ? html`<ul class="tile-grid">${items.map(tile)}</ul>`
        : filtered
          ? html`<p class="empty">조건에 맞는 챌린지가 없습니다. <a href="/challenges">필터 지우기</a></p>`
          : html`<p class="empty">아직 챌린지가 없습니다. <a href="/challenges/new">첫 챌린지를 내 보세요.</a></p>`}
    </div>`;
  },
};

/** 도전 신청 영역: 로그인 상태와 신청 여부에 따라 버튼이 바뀐다. */
function actions(c) {
  const next = encodeURIComponent(`/challenges/${c.id}`);
  if (!viewer()) return html`<a class="btn" href="/login?next=${next}">로그인하고 도전하기</a>`;
  if (!c.joined) return html`<button class="btn" type="button" data-join>도전하기</button>`;
  return html`<a class="btn" href="/logs/new?challenge=${c.id}">풀이 로그 쓰기</a>
    <button class="btn btn-ghost" type="button" data-leave>도전 그만두기</button>`;
}

const voteSection = (c) => {
  if (c.can_vote) return html`<section aria-labelledby="vote-h">
    <h2 id="vote-h">난이도 평가</h2>
    <form class="form vote-form" method="post">
      ${tierPicker({ legend: '내가 느낀 난이도', name: 'level', level: c.my_vote ?? c.difficulty })}
      ${formStatus()}
      <div class="form-actions">
        <button class="btn btn-small" type="submit">${c.my_vote ? '평가 고치기' : '평가 남기기'}</button>
        ${c.my_vote ? html`<button class="btn btn-ghost btn-small" type="button" data-unvote>평가 지우기</button>` : ''}
      </div>
    </form>
  </section>`;
  if (viewer() && !c.can_edit) return html`<section aria-labelledby="vote-h">
    <h2 id="vote-h">난이도 평가</h2>
    <p class="empty">해결 로그를 남기면 이 챌린지의 난이도를 평가할 수 있습니다.</p>
  </section>`;
  return '';
};

const detail = {
  section: 'challenges',
  title: (c) => c.title,
  load: ({ id }) => get(`/challenges/${id}`, { fresh: true }),
  render: (c) => html`<div class="page with-side">
    <div class="main-col">
      <nav class="crumbs" aria-label="상위 경로"><a href="/challenges">챌린지</a><span>${categoryName(c.category)}</span></nav>
      <article class="doc">
        <h1>${c.title}</h1>
        <p class="lead">${c.summary}</p>
        <div class="doc-meta">
          <span class="diff-wrap">${difficulty(c.difficulty)}<span class="diff-note">${c.vote_count ? `해결한 ${c.vote_count}명 평가` : '출제자 기준'}</span></span>
          ${byline(c.author_login, c.author, c.author_standing)}
          ${c.can_edit ? html`<span class="doc-tools"><a href="/challenges/${c.id}/edit">고치기</a><button type="button" class="link-danger" data-delete>지우기</button></span>` : ''}
        </div>
        ${c.tags.length ? html`<ul class="tags" aria-label="태그">${c.tags.map((t) => html`<li><a href="/challenges${qs({ q: t })}">${t}</a></li>`)}</ul>` : ''}
        <div class="challenge-actions">${actions(c)}${formStatus()}</div>
        <div class="prose">${raw(md(c.body))}</div>
      </article>
      ${commentsSection('challenges', c.id, c.comment_count)}
    </div>
    <aside class="side">
      <section aria-labelledby="people-h">
        <h2 id="people-h">도전하는 사람 <span class="count">${c.participants.length}</span></h2>
        ${c.participants.length
          ? html`<ul class="people">${c.participants.map((p) => html`<li><a href="/members/${p.login_id}">${standing(p.standing)} ${p.display_name}</a></li>`)}</ul>`
          : html`<p class="empty">아직 없습니다.</p>`}
      </section>
      ${voteSection(c)}
      <section aria-labelledby="lineage-h">
        <h2 id="lineage-h">풀이 로그</h2>
        ${lineage(c.logs)}
      </section>
    </aside>
  </div>`,
  mount(root, c) {
    const status = root.querySelector('.challenge-actions .form-status');
    const act = (method) => async (e) => {
      const button = e.currentTarget;
      button.disabled = true;
      try {
        await send(method, `/challenges/${c.id}/participants`);
        go(`/challenges/${c.id}`, { replace: true, scroll: false });
      } catch (err) {
        status.textContent = err.message;
        button.disabled = false;
      }
    };
    root.querySelector('[data-join]')?.addEventListener('click', act('POST'));
    root.querySelector('[data-leave]')?.addEventListener('click', act('DELETE'));
    const vote = root.querySelector('.vote-form');
    if (vote) {
      bindForm(vote, async (d) => {
        await send('PUT', `/challenges/${c.id}/difficulty`, { level: pickedLevel(d, 'level') });
        go(`/challenges/${c.id}`, { replace: true, scroll: false });
      });
      vote.querySelector('[data-unvote]')?.addEventListener('click', async (e) => {
        e.currentTarget.disabled = true;
        await send('DELETE', `/challenges/${c.id}/difficulty`);
        go(`/challenges/${c.id}`, { replace: true, scroll: false });
      });
    }
    bindConfirm(root.querySelector('[data-delete]'), '이 챌린지를 지울까요? 내 풀이 로그도 함께 지워집니다.', async () => {
      await send('DELETE', `/challenges/${c.id}`);
      go('/challenges', { replace: true });
    });
    return mountComments(root);
  },
};

const form = (c) => html`<form class="form" method="post">
  ${field({ label: '제목', name: 'title', value: c?.title ?? '', attrs: 'required maxlength="120"' })}
  ${field({ label: '한 줄 요약', name: 'summary', value: c?.summary ?? '', attrs: 'required maxlength="200"' })}
  ${choices({ legend: '분야', name: 'category', options: Object.entries(CATEGORY), selected: c?.category ?? 'algorithm' })}
  ${tierPicker({ legend: '난이도', name: 'difficulty', level: c?.setter_difficulty ?? 8 })}
  ${area({ label: '태그', name: 'tags', value: c?.tags.join(', ') ?? '', rows: 1, hint: '쉼표로 나눠서 6개까지' })}
  ${mdEditor({ label: '문제 설명', name: 'body', value: c?.body ?? '## 문제\n\n\n## 입출력 예시\n\n```text\n\n```\n\n## 힌트\n\n- ' })}
  ${formStatus()}
  <div class="form-actions"><button class="btn" type="submit">${c ? '고친 내용 저장' : '챌린지 내기'}</button></div>
</form>`;

const read = (d) => ({
  title: d.get('title'),
  summary: d.get('summary'),
  category: d.get('category'),
  difficulty: pickedLevel(d, 'difficulty'),
  tags: String(d.get('tags') ?? '').split(',').map((t) => t.trim()).filter(Boolean),
  body: d.get('body'),
});

const create = {
  section: 'challenges',
  title: () => '챌린지 내기',
  load: async () => { await requireLogin(); return null; },
  render: () => html`<div class="page narrow">${pageHead('챌린지 내기')}${form(null)}</div>`,
  mount(root) {
    bindForm(root.querySelector('form'), async (d) => {
      const { id } = await send('POST', '/challenges', read(d));
      go(`/challenges/${id}`, { replace: true });
    });
  },
};

const edit = {
  section: 'challenges',
  title: () => '챌린지 고치기',
  load: async ({ id }) => { await requireLogin(); return get(`/challenges/${id}`, { fresh: true }); },
  render: (c) => html`<div class="page narrow">${pageHead('챌린지 고치기')}${c.can_edit ? form(c) : html`<p class="empty">낸 사람만 고칠 수 있습니다.</p>`}</div>`,
  mount(root, c) {
    const f = root.querySelector('form');
    if (f) bindForm(f, async (d) => {
      await send('PUT', `/challenges/${c.id}`, read(d));
      go(`/challenges/${c.id}`, { replace: true });
    });
  },
};

export const routes = [
  [/^\/challenges\/?$/, list],
  [/^\/challenges\/new$/, create],
  [/^\/challenges\/(?<id>\d+)$/, detail],
  [/^\/challenges\/(?<id>\d+)\/edit$/, edit],
];

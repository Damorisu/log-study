// 여러 화면이 같이 쓰는 조각
import { plain } from '../md.js';
import { icon } from '../icons.js';
import { STATUS, byline, glyph, html, raw, shortDate, statusTag, time } from '../ui.js';

export const pageHead = (title, actions = '') => html`<header class="page-head">
  <h1>${title}</h1>${actions ? html`<div class="page-actions">${actions}</div>` : ''}
</header>`;

const COMMENT_ICON = raw('<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M1 2H15V12H6.5L3 15.5V12H1ZM3 4V10H13V4Z"/></svg>');

export const commentCount = (n) => (n > 0
  ? html`<span class="comment-count" aria-label="댓글 ${n}개">${COMMENT_ICON}<span>${n}</span></span>`
  : '');

const lockMark = (l) => (l.locked ? html`<span class="lock-mark" title="해결하면 볼 수 있습니다">${icon('lock', 'lock-icon')}<span class="sr">잠긴 로그</span></span>` : '');

export const logRow = (l) => html`<li><a class="log-row${l.locked ? ' is-locked' : ''}" href="/logs/${l.id}">
  ${statusTag(l.status)}
  <span class="log-row-main">
    <span class="log-row-head">${lockMark(l)}<span class="log-row-title">${l.title}</span>${commentCount(l.comment_count)}</span>
    <span class="log-row-challenge">${l.challenge_title}</span>
  </span>
  ${byline(l.author_login, l.author, l.standing, { link: false })}
  ${time(l.created_at, shortDate)}
</a></li>`;

export const noticeItem = (n) => html`<li><a class="notice-row" href="/notices/${n.id}">
  ${n.pinned ? html`<span class="pin">${glyph('doing')}<span>고정</span></span>` : ''}
  <span class="notice-head"><span class="notice-title">${n.title}</span>${commentCount(n.comment_count)}</span>
  <span class="notice-excerpt">${plain(n.excerpt, 90)}</span>
  ${time(n.created_at)}
</a></li>`;

export const tally = (c) => html`<span class="tally" aria-label="해결 ${c.solved_count}, 진행 중 ${c.doing_count}, 막힘 ${c.stuck_count}">
  <span>${glyph('solved')}${c.solved_count}</span>
  <span>${glyph('doing')}${c.doing_count}</span>
  <span>${glyph('stuck')}${c.stuck_count}</span>
</span>`;

/** 계보: 같은 챌린지에 쌓인 로그. 오래된 것이 위. 학년·기수별로 묶는다. */
export function lineage(logs, currentId) {
  if (!logs.length) return html`<p class="empty">아직 로그가 없습니다. 첫 기록을 남길 차례입니다.</p>`;
  const groups = [];
  for (const l of logs) {
    const last = groups.at(-1);
    if (last && last.label === l.standing.label) last.logs.push(l);
    else groups.push({ label: l.standing.label, logs: [l] });
  }
  return html`<ol class="lineage">${groups.map((g) => html`
    <li class="lineage-cohort">
      <span class="lineage-label">${g.label}</span>
      <ol>${g.logs.map((l) => html`
        <li class="node node-${l.status}">
          <a href="/logs/${l.id}"${raw(l.id === currentId ? ' aria-current="page"' : '')}>
            ${glyph(l.status)}
            <span class="node-title">${lockMark(l)}${l.title}</span>
            <span class="node-meta">${l.author} <span class="sep"></span>${STATUS[l.status].label}</span>
          </a>
        </li>`)}
      </ol>
    </li>`)}
  </ol>`;
}

export const notFound = {
  title: () => '없는 페이지',
  load: async () => null,
  render: () => html`<div class="page narrow">
    ${pageHead('없는 페이지입니다')}
    <p><a class="btn" href="/">처음으로</a></p>
  </div>`,
};

export const failure = {
  title: () => '불러오지 못함',
  render: (e) => html`<div class="page narrow">
    ${pageHead(e.status === 404 ? (location.pathname.startsWith('/members/') ? '없는 회원입니다' : '없는 글입니다') : '불러오지 못했습니다')}
    ${e.status === 404 ? '' : html`<p class="empty">${e.message}</p>`}
    <p><a class="btn" href="/">처음으로</a></p>
  </div>`,
};

export const docTools = ({ editHref, canEdit, canDelete = canEdit, deleteId }) => canEdit || canDelete
  ? html`<span class="doc-tools">${canEdit ? html`<a href="${editHref}">고치기</a>` : ''}${canDelete ? html`<button type="button" class="link-danger" data-delete${deleteId === undefined ? '' : html`="${deleteId}"`}>지우기</button>` : ''}</span>`
  : '';

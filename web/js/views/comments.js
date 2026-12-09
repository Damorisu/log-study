// 댓글과 답글: 공지·챌린지·풀이 로그 상세 화면 아래에 붙는다.
import { get, send } from '../api.js';
import { hydrate } from '../embeds.js';
import { bindConfirm, bindForm, formStatus, mdEditor } from '../form.js';
import { md } from '../md.js';
import { onSessionChange, viewer } from '../session.js';
import { byline, html, prefersReducedMotion, raw, time, toString } from '../ui.js';

const MAX_DEPTH = 3;

const dateTimeFmt = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const formatDateTime = (iso) => dateTimeFmt.format(new Date(iso));

// 세션 변경 구독을 모듈 단위로 묶어 화면을 벗어나면 자동으로 정리한다.
const mounted = new Set();
onSessionChange(() => {
  for (const entry of mounted) {
    if (!entry.section.isConnected) {
      entry.cleanup();
      continue;
    }
    entry.onSession();
  }
});

/** 상세 화면 본문 아래에 놓는 댓글 구역 뼈대. */
export const commentsSection = (kind, id, count = 0) => html`<section class="comments" id="comments" data-comments-kind="${kind}" data-comments-id="${id}" aria-labelledby="comments-h">
  <header class="comments-head">
    <h2 id="comments-h">댓글 <span class="count" data-comments-count>${Number(count) || 0}</span></h2>
  </header>
  <div class="comments-list-wrap" data-comments-list></div>
  <div class="comments-composer" data-comments-composer></div>
</section>`;

function buildTree(comments) {
  const nodes = new Map(comments.map((c) => [c.id, { comment: c, children: [] }]));
  const roots = [];
  for (const c of comments) {
    const node = nodes.get(c.id);
    if (c.parent_id != null && nodes.has(c.parent_id)) {
      nodes.get(c.parent_id).children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

function flattenDeep(node, out) {
  const stack = node.children.map(child => ({ child, parent: node.comment })).reverse();
  while (stack.length) {
    const { child, parent } = stack.pop();
    out.push({ comment: child.comment, replyTo: parent });
    for (let i = child.children.length - 1; i >= 0; i--) {
      stack.push({ child: child.children[i], parent: child.comment });
    }
  }
}

const ICONS = {
  reply: '<path d="M6.5 3.5 2.5 7.5l4 4M2.5 7.5h7a4 4 0 0 1 4 4v1"/>',
  replyTo: '<path d="M3.5 2.5v6h9M9.5 5.5l3 3-3 3"/>',
  edit: '<path d="M10.5 2.5l3 3-8 8h-3v-3zM8.5 4.5l3 3"/>',
  delete: '<path d="M2.5 4.5h11M6 4.5v-2h4v2M4 4.5l.8 9h6.4l.8-9M6.75 7v4M9.25 7v4"/>',
};
const icon = (name) => raw(`<svg class="comment-icon" viewBox="0 0 16 16" aria-hidden="true">${ICONS[name]}</svg>`);

function renderReplyTo(parent) {
  if (!parent) return '';
  const label = parent.deleted || !parent.author ? '삭제된 댓글' : `@${parent.author}`;
  return html`<p class="comment-reply-to"><a href="#comment-${parent.id}">${icon('replyTo')}<span>${label}</span></a></p>`;
}

function renderComment(c, replyTo, loggedIn) {
  if (c.deleted) {
    return html`<article class="comment is-deleted" id="comment-${c.id}">
      <p class="comment-deleted">삭제된 댓글입니다.</p>
    </article>`;
  }
  const hasActions = loggedIn || c.can_edit || c.can_delete;
  return html`<article class="comment" id="comment-${c.id}" data-comment-id="${c.id}">
    <header class="comment-head">
      ${byline(c.author_login, c.author, c.standing)}
      <a class="comment-time" href="#comment-${c.id}">${time(c.created_at, formatDateTime)}</a>
      ${c.edited_at ? html`<span class="comment-edited" title="${formatDateTime(c.edited_at)}">수정됨</span>` : ''}
    </header>
    ${renderReplyTo(replyTo)}
    <div class="comment-body prose" data-comment-body>${raw(md(c.body))}</div>
    <div class="comment-edit-slot" data-edit-slot="${c.id}"></div>
    ${hasActions ? html`<div class="comment-actions" data-comment-actions>
      ${loggedIn ? html`<button type="button" class="comment-act" data-comment-reply="${c.id}" aria-expanded="false">${icon('reply')}<span>답글</span></button>` : ''}
      ${c.can_edit || c.can_delete ? html`<span class="comment-own">
        ${c.can_edit ? html`<button type="button" class="comment-act" data-comment-edit="${c.id}">${icon('edit')}<span>고치기</span></button>` : ''}
        ${c.can_delete ? html`<button type="button" class="comment-act is-danger" data-comment-delete="${c.id}">${icon('delete')}<span>지우기</span></button>` : ''}
      </span>` : ''}
    </div>` : ''}
  </article>`;
}

function renderTree(nodes, depth, loggedIn) {
  if (!nodes.length) return '';
  const cls = depth === 0 ? 'comment-list' : 'comment-children';
  if (depth === MAX_DEPTH) {
    const flat = [];
    for (const node of nodes) {
      flat.push({ comment: node.comment, replyTo: null });
      flattenDeep(node, flat);
    }
    return html`<ol class="${cls}" data-depth="${depth}">${flat.map(({ comment, replyTo }) => html`<li class="comment-item">
      ${renderComment(comment, replyTo, loggedIn)}
      <div class="comment-reply-slot" data-reply-slot="${comment.id}"></div>
    </li>`)}</ol>`;
  }
  return html`<ol class="${cls}" data-depth="${depth}">${nodes.map((node) => html`<li class="comment-item">
    ${renderComment(node.comment, null, loggedIn)}
    <div class="comment-reply-slot" data-reply-slot="${node.comment.id}"></div>
    ${renderTree(node.children, depth + 1, loggedIn)}
  </li>`)}</ol>`;
}

/** 댓글 구역을 찾아 목록을 불러오고 쓰기·답글·고치기·지우기 동작을 붙인다. */
export function mountComments(root) {
  const section = root?.querySelector('[data-comments-kind][data-comments-id]');
  if (!section) return () => {};

  const kind = section.dataset.commentsKind;
  const targetId = Number(section.dataset.commentsId);

  const endpoint = `/${kind}/${targetId}/comments`;
  const listEl = section.querySelector('[data-comments-list]');
  const composerEl = section.querySelector('[data-comments-composer]');
  const countEl = section.querySelector('[data-comments-count]');

  let comments = [];
  let byId = new Map();
  let activeInline = null; // null | { mode: 'reply' | 'edit', id: number }
  let loadToken = 0;
  let initialLoaded = false;
  let highlightTimer = 0;
  let highlightedEl = null;

  const commentEl = (id) => {
    const el = document.getElementById(`comment-${id}`);
    return el && section.contains(el) ? el : null;
  };

  function highlightComment(el) {
    if (highlightedEl) {
      highlightedEl.classList.remove('is-highlight');
      highlightedEl = null;
    }
    clearTimeout(highlightTimer);
    void el.offsetWidth;
    el.classList.add('is-highlight');
    highlightedEl = el;
    highlightTimer = setTimeout(() => {
      el.classList.remove('is-highlight');
      if (highlightedEl === el) highlightedEl = null;
    }, 2400);
  }

  function revealCreated(id) {
    const el = commentEl(id);
    if (!el) return;
    if (!prefersReducedMotion()) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    highlightComment(el);
  }

  function jumpToHash() {
    const m = /^#comment-(\d+)$/.exec(location.hash);
    if (!m) return;
    const el = commentEl(m[1]);
    if (!el) return;
    el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
    highlightComment(el);
  }

  function closeInline({ restoreFocus = false } = {}) {
    if (!activeInline) return;
    const { mode, id } = activeInline;
    activeInline = null;
    if (mode === 'reply') {
      const slot = listEl.querySelector(`[data-reply-slot="${id}"]`);
      if (slot) slot.innerHTML = '';
      const btn = listEl.querySelector(`[data-comment-reply="${id}"]`);
      if (btn) {
        btn.setAttribute('aria-expanded', 'false');
        if (restoreFocus) btn.focus();
      }
    } else if (mode === 'edit') {
      const article = commentEl(id);
      if (article) {
        const slot = article.querySelector(`[data-edit-slot="${id}"]`);
        if (slot) slot.innerHTML = '';
        const bodyEl = article.querySelector('[data-comment-body]');
        const actionsEl = article.querySelector('[data-comment-actions]');
        if (bodyEl) bodyEl.hidden = false;
        if (actionsEl) actionsEl.hidden = false;
        if (restoreFocus) article.querySelector(`[data-comment-edit="${id}"]`)?.focus();
      }
    }
  }

  function openReply(id) {
    if (!viewer()) return;
    const parent = byId.get(id);
    if (!parent || parent.deleted) return;
    if (activeInline?.mode === 'reply' && activeInline.id === id) {
      closeInline({ restoreFocus: true });
      return;
    }
    closeInline();
    const slot = listEl.querySelector(`[data-reply-slot="${id}"]`);
    const btn = listEl.querySelector(`[data-comment-reply="${id}"]`);
    if (!slot) return;
    activeInline = { mode: 'reply', id };
    if (btn) btn.setAttribute('aria-expanded', 'true');
    slot.innerHTML = toString(html`<form class="comment-form comment-reply-form" method="post">
      ${mdEditor({ label: '답글', name: 'reply', compact: true, rows: 3 })}
      ${formStatus()}
      <div class="form-actions">
        <button class="btn btn-small" type="submit">답글 남기기</button>
        <button class="btn btn-small btn-ghost" type="button" data-inline-cancel>취소</button>
      </div>
    </form>`);
    const form = slot.querySelector('form');
    bindForm(form, async (d) => {
      const body = String(d.get('reply') ?? '');
      if (!body.trim()) throw new Error('댓글을 입력하세요.');
      const { id: createdId } = await send('POST', endpoint, { body, parent_id: id });
      await reload({ highlightId: createdId });
    });
    form.querySelector('[data-inline-cancel]')?.addEventListener('click', () => {
      closeInline({ restoreFocus: true });
    });
    form.querySelector('textarea')?.focus();
  }

  function openEdit(id) {
    const comment = byId.get(id);
    if (!comment || !comment.can_edit || comment.deleted) return;
    if (activeInline?.mode === 'edit' && activeInline.id === id) {
      closeInline({ restoreFocus: true });
      return;
    }
    closeInline();
    const article = commentEl(id);
    const slot = article?.querySelector(`[data-edit-slot="${id}"]`);
    if (!article || !slot) return;
    activeInline = { mode: 'edit', id };
    const bodyEl = article.querySelector('[data-comment-body]');
    const actionsEl = article.querySelector('[data-comment-actions]');
    if (bodyEl) bodyEl.hidden = true;
    if (actionsEl) actionsEl.hidden = true;
    slot.innerHTML = toString(html`<form class="comment-form comment-edit-form" method="post">
      ${mdEditor({ label: '댓글 고치기', name: 'edit', value: comment.body, compact: true, rows: 4 })}
      ${formStatus()}
      <div class="form-actions">
        <button class="btn btn-small" type="submit">저장</button>
        <button class="btn btn-small btn-ghost" type="button" data-inline-cancel>취소</button>
      </div>
    </form>`);
    const form = slot.querySelector('form');
    bindForm(form, async (d) => {
      const body = String(d.get('edit') ?? '');
      if (!body.trim()) throw new Error('댓글을 입력하세요.');
      await send('PATCH', `/comments/${id}`, { body });
      await reload();
    });
    form.querySelector('[data-inline-cancel]')?.addEventListener('click', () => {
      closeInline({ restoreFocus: true });
    });
    const ta = form.querySelector('textarea');
    if (ta) {
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }
  }

  function renderComposer() {
    if (!viewer()) {
      const next = encodeURIComponent(location.pathname + location.search + location.hash);
      composerEl.innerHTML = toString(html`<p class="comments-login"><a href="/login?next=${next}">댓글을 남기려면 로그인하세요</a></p>`);
      return;
    }
    composerEl.innerHTML = toString(html`<form class="comment-form comment-new-form" method="post">
      ${mdEditor({ label: '댓글', name: 'body', compact: true, rows: 4 })}
      ${formStatus()}
      <div class="form-actions">
        <button class="btn btn-small" type="submit">댓글 남기기</button>
      </div>
    </form>`);
    const form = composerEl.querySelector('form');
    bindForm(form, async (d) => {
      const body = String(d.get('body') ?? '');
      if (!body.trim()) throw new Error('댓글을 입력하세요.');
      const { id: createdId } = await send('POST', endpoint, { body });
      renderComposer();
      await reload({ highlightId: createdId });
    });
  }

  function renderList() {
    activeInline = null;
    const activeCount = comments.filter((c) => !c.deleted).length;
    if (countEl) countEl.textContent = String(activeCount);
    if (!comments.length) {
      listEl.innerHTML = '';
      return;
    }
    const roots = buildTree(comments);
    listEl.innerHTML = toString(renderTree(roots, 0, Boolean(viewer())));
    hydrate(listEl);
    for (const btn of listEl.querySelectorAll('[data-comment-delete]')) {
      const commentId = Number(btn.dataset.commentDelete);
      bindConfirm(btn, '이 댓글을 지울까요?', async () => {
        await send('DELETE', `/comments/${commentId}`);
        await reload();
      });
    }
  }

  async function reload({ highlightId = null, checkHash = false } = {}) {
    const token = ++loadToken;
    try {
      const data = await get(endpoint, { fresh: true });
      if (token !== loadToken || !section.isConnected) return;
      comments = data;
      byId = new Map(comments.map((c) => [c.id, c]));
      const savedX = window.scrollX;
      const savedY = window.scrollY;
      renderList();
      section.querySelector('[data-reload-error]')?.remove();
      if (highlightId != null) {
        revealCreated(highlightId);
      } else if (checkHash) {
        jumpToHash();
      } else if (Math.abs(window.scrollY - savedY) > 1) {
        window.scrollTo(savedX, savedY);
      }
    } catch (err) {
      if (token !== loadToken || !section.isConnected) return;
      if (!initialLoaded) {
        listEl.innerHTML = toString(html`<p class="comments-error" role="alert">${err.message}</p>`);
      } else {
        let note = section.querySelector('[data-reload-error]');
        if (!note) {
          note = document.createElement('p');
          note.className = 'comments-error';
          note.setAttribute('role', 'alert');
          note.dataset.reloadError = '';
          listEl.before(note);
        }
        note.textContent = err.message;
      }
    } finally {
      if (token === loadToken) initialLoaded = true;
    }
  }

  function onListClick(e) {
    const replyBtn = e.target.closest('[data-comment-reply]');
    if (replyBtn) {
      openReply(Number(replyBtn.dataset.commentReply));
      return;
    }
    const editBtn = e.target.closest('[data-comment-edit]');
    if (editBtn) {
      openEdit(Number(editBtn.dataset.commentEdit));
      return;
    }
    const hashLink = e.target.closest('a[href^="#comment-"]');
    if (hashLink) {
      const m = /^#comment-(\d+)$/.exec(hashLink.getAttribute('href') ?? '');
      if (m && location.hash === `#comment-${m[1]}`) {
        const target = commentEl(m[1]);
        if (target) highlightComment(target);
      }
    }
  }

  function onKeyDown(e) {
    if (e.key !== 'Escape' || e.defaultPrevented || !activeInline) return;
    if (document.querySelector('dialog[open]')) return;
    if (!section.isConnected) {
      cleanup();
      return;
    }
    e.preventDefault();
    closeInline({ restoreFocus: true });
  }

  function onHashChange() {
    if (!section.isConnected) {
      cleanup();
      return;
    }
    const m = /^#comment-(\d+)$/.exec(location.hash);
    if (!m) return;
    const el = commentEl(m[1]);
    if (el) highlightComment(el);
  }

  const sessionEntry = {
    section,
    cleanup,
    onSession() {
      closeInline();
      renderComposer();
      reload();
    },
  };

  function cleanup() {
    loadToken++;
    mounted.delete(sessionEntry);
    listEl.removeEventListener('click', onListClick);
    document.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('hashchange', onHashChange);
    clearTimeout(highlightTimer);
  }

  mounted.add(sessionEntry);
  listEl.addEventListener('click', onListClick);
  document.addEventListener('keydown', onKeyDown);
  window.addEventListener('hashchange', onHashChange);

  renderComposer();
  reload({ checkHash: true });
  return cleanup;
}

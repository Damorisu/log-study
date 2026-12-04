// 화면들. 각 화면은 load(데이터) → render(HTML) → mount(동작 연결, 정리 함수 반환) 순서로 쓰인다.
import { get, qs } from './api.js';
import { mountField } from './field.js';
import { logoSVG, playIntro } from './logo.js';
import { md, plain } from './md.js';
import {
  CATEGORY, STATUS, byline, categoryName, cohort, difficulty, glyph, html,
  prefersReducedMotion, raw, shortDate, statusTag, time,
} from './ui.js';

// ── 공통 조각 ─────────────────────────────────────

const logRow = (l) => html`<li><a class="log-row" href="/logs/${l.id}">
  ${statusTag(l.status)}
  <span class="log-row-main">
    <span class="log-row-title">${l.title}</span>
    <span class="log-row-challenge">${l.challenge_title}</span>
  </span>
  ${byline(l.author, l.author_cohort)}
  ${time(l.created_at, shortDate)}
</a></li>`;

const tally = (c) => html`<span class="tally" aria-label="해결 ${c.solved_count}, 진행 중 ${c.doing_count}, 막힘 ${c.stuck_count}">
  <span>${glyph('solved')}${c.solved_count}</span>
  <span>${glyph('doing')}${c.doing_count}</span>
  <span>${glyph('stuck')}${c.stuck_count}</span>
</span>`;

/** 계보: 같은 챌린지에 기수별로 쌓인 로그. 오래된 것(선배)이 위. */
function lineage(logs, currentId) {
  if (!logs.length) {
    return html`<p class="empty">아직 남은 로그가 없습니다. 첫 기록을 남길 차례입니다.</p>`;
  }
  const groups = new Map();
  for (const l of logs) {
    if (!groups.has(l.author_cohort)) groups.set(l.author_cohort, []);
    groups.get(l.author_cohort).push(l);
  }
  const cohorts = [...groups.keys()].sort((a, b) => a - b);
  return html`<ol class="lineage">${cohorts.map((c) => html`
    <li class="lineage-cohort">
      <span class="lineage-label">${cohort(c)}</span>
      <ol>${groups.get(c).map((l) => html`
        <li class="node node-${l.status}">
          <a href="/logs/${l.id}"${raw(l.id === currentId ? ' aria-current="page"' : '')}>
            ${glyph(l.status)}
            <span class="node-title">${l.title}</span>
            <span class="node-meta">${l.author} <span class="sep"></span>${STATUS[l.status].label}</span>
          </a>
        </li>`)}
      </ol>
    </li>`)}
  </ol>`;
}

const pageHead = (title, lead) => html`<header class="page-head">
  <h1>${title}</h1>${lead ? html`<p class="lead">${lead}</p>` : ''}
</header>`;

// ── 홈 ────────────────────────────────────────────

const home = {
  title: () => '.log 스터디',
  async load() {
    const [cohorts, logs, notices] = await Promise.all([get('/cohorts'), get('/logs?limit=200'), get('/notices')]);
    return { cohorts, logs, notices };
  },
  render({ cohorts, logs, notices }) {
    const byCohort = new Map(cohorts.map((c) => [c.cohort, []]));
    for (const l of [...logs].reverse()) byCohort.get(l.author_cohort)?.push(l);
    return html`
<section class="hero">
  <canvas class="field" aria-hidden="true"></canvas>
  <div class="hero-inner">
    <h1 class="hero-logo"><button class="logo-replay" type="button" title="로고 다시 조립하기">${raw(logoSVG({ label: '.log 스터디' }))}</button></h1>
    <p class="hero-lead">선배의 풀이에서 시작해<br>다음 기수에게 남기는 기록</p>
    <div class="hero-actions">
      <a class="btn btn-primary" href="/challenges">챌린지 고르기</a>
      <a class="btn btn-quiet" href="/logs">최신 로그 읽기</a>
    </div>
  </div>
  ${logs.length ? html`<div class="tail-f">
    <span class="tail-f-cmd" aria-hidden="true">tail -f .log</span>
    <a class="tail-f-line" href="/logs/${logs[0].id}"><span class="tail-f-text">${logs[0].title}</span></a>
  </div>` : ''}
</section>

<section class="section chronicle" aria-labelledby="chronicle-h">
  <header class="section-head">
    <h2 id="chronicle-h">기수 연대기</h2>
    <p>기수마다 남긴 풀이 로그입니다. 칸 하나가 로그 하나입니다.</p>
  </header>
  <ol class="cohorts">${cohorts.map((c) => html`
    <li class="cohort-col">
      <div class="cohort-head">
        <span class="cohort-no">${cohort(c.cohort)}</span>
        <span class="cohort-meta">회원 ${c.members}명 <span class="sep"></span>챌린지 ${c.challenges}개 출제</span>
      </div>
      <div class="tape">${byCohort.get(c.cohort).map((l, i) => html`<a class="cell cell-${l.status}" style="--i:${i}" href="/logs/${l.id}" title="${l.title}"><span class="sr">${l.title} (${STATUS[l.status].label})</span></a>`)}</div>
      <p class="cohort-sum">로그 ${c.logs}개 중 ${c.solved}개 해결</p>
    </li>`)}
  </ol>
  <p class="legend">${statusTag('solved')}${statusTag('doing')}${statusTag('stuck')}</p>
</section>

<section class="section split">
  <div>
    <header class="section-head row"><h2>최신 풀이 로그</h2><a class="more" href="/logs">전체 보기</a></header>
    <ul class="log-list">${logs.slice(0, 6).map(logRow)}</ul>
  </div>
  <div>
    <header class="section-head row"><h2>공지</h2><a class="more" href="/notices">전체 보기</a></header>
    <ul class="notice-list compact">${notices.slice(0, 4).map(noticeRow)}</ul>
  </div>
</section>`;
  },
  mount(root, { logs }) {
    const reduced = prefersReducedMotion();
    const cleanups = [];

    const canvas = root.querySelector('.field');
    try {
      const stop = mountField(canvas, { reduced });
      if (stop) cleanups.push(stop);
      else canvas.classList.add('no-gl');
    } catch (e) {
      console.warn('배경 효과를 끕니다:', e);
      canvas.classList.add('no-gl');
    }

    const svg = root.querySelector('.hero-logo svg');
    const seen = sessionStorage.getItem('intro') === '1';
    playIntro(svg, { reduced: reduced || seen });
    sessionStorage.setItem('intro', '1');
    root.querySelector('.logo-replay').addEventListener('click', () => playIntro(svg, { reduced }));

    // tail -f: 최근 로그 제목을 한 글자씩 받아 적는다. 포인터를 올리면 멈춘다.
    const line = root.querySelector('.tail-f-line');
    if (line && logs.length > 1 && !reduced) {
      const text = line.querySelector('.tail-f-text');
      const recent = logs.slice(0, 8);
      let index = 0, timer = 0, paused = false;
      const typeNext = () => {
        if (paused) { timer = setTimeout(typeNext, 600); return; }
        index = (index + 1) % recent.length;
        const l = recent[index];
        line.href = `/logs/${l.id}`;
        line.dataset.status = l.status;
        let n = 0;
        const step = () => {
          text.textContent = l.title.slice(0, ++n);
          timer = n < l.title.length ? setTimeout(step, 28) : setTimeout(typeNext, 3800);
        };
        step();
      };
      line.dataset.status = recent[0].status;
      timer = setTimeout(typeNext, 4200);
      const pause = () => { paused = true; };
      const resume = () => { paused = false; };
      line.addEventListener('pointerenter', pause);
      line.addEventListener('pointerleave', resume);
      line.addEventListener('focus', pause);
      line.addEventListener('blur', resume);
      cleanups.push(() => clearTimeout(timer));
    }
    return () => cleanups.forEach((f) => f());
  },
};

// ── 공지 ──────────────────────────────────────────

const noticeRow = (n) => html`<li><a class="notice-row" href="/notices/${n.id}">
  ${n.pinned ? html`<span class="pin">${glyph('doing')}<span>고정</span></span>` : ''}
  <span class="notice-title">${n.title}</span>
  <span class="notice-excerpt">${plain(n.excerpt, 90)}</span>
  ${time(n.created_at)}
</a></li>`;

const notices = {
  section: 'notices',
  title: () => '공지',
  load: () => get('/notices'),
  render: (items) => html`<div class="page">
    ${pageHead('공지', '운영진이 올리는 안내입니다. 고정된 글을 먼저 읽어 주세요.')}
    ${items.length ? html`<ul class="notice-list">${items.map(noticeRow)}</ul>` : html`<p class="empty">아직 공지가 없습니다.</p>`}
  </div>`,
};

const notice = {
  section: 'notices',
  title: (n) => n.title,
  load: ({ id }) => get(`/notices/${id}`),
  render: (n) => html`<div class="page narrow">
    <nav class="crumbs" aria-label="상위 경로"><a href="/notices">공지</a></nav>
    <article class="doc">
      <h1>${n.title}</h1>
      <div class="doc-meta">${n.pinned ? html`<span class="pin">${glyph('doing')}<span>고정</span></span>` : ''}${byline(n.author, n.author_cohort)}${time(n.created_at)}</div>
      <div class="prose">${raw(md(n.body))}</div>
    </article>
  </div>`,
};

// ── 챌린지 ────────────────────────────────────────

const challengeTile = (c) => html`<li><a class="tile" href="/challenges/${c.id}">
  <span class="tile-top"><span class="tile-cat">${categoryName(c.category)}</span>${difficulty(c.difficulty)}</span>
  <span class="tile-title">${c.title}</span>
  <span class="tile-summary">${c.summary}</span>
  <span class="tile-foot">${tally(c)}<span class="tile-cohort">${cohort(c.cohort)} 출제</span></span>
</a></li>`;

const challenges = {
  section: 'challenges',
  title: () => '챌린지',
  async load(_, query) {
    const filter = {
      category: query.get('category') || '',
      difficulty: query.get('difficulty') || '',
      q: query.get('q') || '',
    };
    return { filter, items: await get(`/challenges${qs(filter)}`) };
  },
  render({ filter, items }) {
    const link = (patch) => `/challenges${qs({ ...filter, ...patch })}`;
    const current = (on) => raw(on ? ' aria-current="true"' : '');
    const filtered = filter.category || filter.difficulty || filter.q;
    return html`<div class="page">
      ${pageHead('챌린지', '기수가 바뀌어도 남는 문제입니다. 선배들의 로그를 먼저 읽고 시작하세요.')}
      <div class="filters">
        <nav class="seg" aria-label="분야">
          <a href="${link({ category: '' })}"${current(!filter.category)}>전체</a>
          ${Object.entries(CATEGORY).map(([k, v]) => html`<a href="${link({ category: k })}"${current(filter.category === k)}>${v}</a>`)}
        </nav>
        <nav class="seg seg-diff" aria-label="난이도">
          <a href="${link({ difficulty: '' })}"${current(!filter.difficulty)}>모든 난이도</a>
          ${[1, 2, 3, 4, 5].map((d) => html`<a href="${link({ difficulty: d })}"${current(filter.difficulty === String(d))}>${difficulty(d)}</a>`)}
        </nav>
        <form class="search" role="search" action="/challenges">
          ${filter.category ? html`<input type="hidden" name="category" value="${filter.category}">` : ''}
          ${filter.difficulty ? html`<input type="hidden" name="difficulty" value="${filter.difficulty}">` : ''}
          <label class="sr" for="challenge-q">챌린지 검색</label>
          <input id="challenge-q" name="q" type="search" value="${filter.q}" placeholder="제목이나 태그로 찾기" autocomplete="off">
          <button class="btn btn-small" type="submit">찾기</button>
        </form>
      </div>
      ${items.length
        ? html`<ul class="tile-grid">${items.map(challengeTile)}</ul>`
        : html`<p class="empty">조건에 맞는 챌린지가 없습니다. ${filtered ? html`<a href="/challenges">필터 지우기</a>` : ''}</p>`}
    </div>`;
  },
};

const challenge = {
  section: 'challenges',
  title: (c) => c.title,
  load: ({ id }) => get(`/challenges/${id}`),
  render: (c) => html`<div class="page with-side">
    <div class="main-col">
      <nav class="crumbs" aria-label="상위 경로"><a href="/challenges">챌린지</a><span>${categoryName(c.category)}</span></nav>
      <article class="doc">
        <h1>${c.title}</h1>
        <p class="lead">${c.summary}</p>
        <div class="doc-meta">${difficulty(c.difficulty)}${byline(c.author, c.author_cohort)}<span>${cohort(c.cohort)} 출제</span></div>
        <ul class="tags" aria-label="태그">${c.tags.map((t) => html`<li><a href="/challenges${qs({ q: t })}">${t}</a></li>`)}</ul>
        <div class="prose">${raw(md(c.body))}</div>
      </article>
    </div>
    <aside class="side" aria-labelledby="lineage-h">
      <h2 id="lineage-h">이 챌린지의 계보</h2>
      <p class="side-note">위에서 아래로, 선배의 기록에서 후배의 기록으로 이어집니다.</p>
      ${lineage(c.logs)}
    </aside>
  </div>`,
};

// ── 풀이 로그 ─────────────────────────────────────

const logs = {
  section: 'logs',
  title: () => '풀이 로그',
  async load(_, query) {
    const status = STATUS[query.get('status')] ? query.get('status') : '';
    return { status, items: await get(`/logs${qs({ status, limit: 200 })}`) };
  },
  render({ status, items }) {
    const tab = (key, label) => html`<a href="/logs${qs({ status: key })}"${raw(status === key ? ' aria-current="true"' : '')}>${key ? glyph(key) : ''}${label}</a>`;
    return html`<div class="page">
      ${pageHead('풀이 로그', '답보다 과정을 남깁니다. 막힌 기록도 다음 사람에게는 지도가 됩니다.')}
      <nav class="seg seg-status" aria-label="상태">
        ${tab('', '전체')}${tab('solved', '해결')}${tab('doing', '진행 중')}${tab('stuck', '막힘')}
      </nav>
      ${items.length ? html`<ul class="log-list">${items.map(logRow)}</ul>` : html`<p class="empty">이 상태의 로그가 없습니다.</p>`}
    </div>`;
  },
};

const log = {
  section: 'logs',
  title: (l) => l.title,
  load: ({ id }) => get(`/logs/${id}`),
  render(l) {
    const family = [...l.related, l].sort((a, b) => a.created_at.localeCompare(b.created_at));
    return html`<div class="page with-side">
      <div class="main-col">
        <nav class="crumbs" aria-label="상위 경로"><a href="/logs">풀이 로그</a><a href="/challenges/${l.challenge_id}">${l.challenge_title}</a></nav>
        <article class="doc">
          <h1>${l.title}</h1>
          <div class="doc-meta">${statusTag(l.status)}${byline(l.author, l.author_cohort)}${time(l.created_at)}</div>
          <div class="prose">${raw(md(l.body))}</div>
        </article>
      </div>
      <aside class="side" aria-labelledby="lineage-h">
        <h2 id="lineage-h">같은 챌린지의 기록</h2>
        <p class="side-note"><a href="/challenges/${l.challenge_id}">${l.challenge_title}</a>에 남은 기수별 시도입니다.</p>
        ${lineage(family, l.id)}
      </aside>
    </div>`;
  },
};

// ── 오류 ──────────────────────────────────────────

const notFound = {
  title: () => '없는 페이지',
  load: async () => null,
  render: () => html`<div class="page narrow">
    ${pageHead('없는 페이지입니다', '주소가 바뀌었거나 지워진 글입니다.')}
    <p><a class="btn" href="/">처음으로</a></p>
  </div>`,
};

const failure = {
  title: () => '불러오지 못함',
  render: (e) => html`<div class="page narrow">
    ${pageHead(e.status === 404 ? '찾는 글이 없습니다' : '불러오지 못했습니다', e.message)}
    <p><a class="btn" href="/">처음으로</a></p>
  </div>`,
};

export const views = { home, notices, notice, challenges, challenge, logs, log, notFound, failure };

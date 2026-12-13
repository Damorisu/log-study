// 홈: 로고 히어로, 기수 연대기(미래로 뻗는 그래프), 최신 챌린지, 공지
import { awardsPanel } from './awards.js';
import { get } from '../api.js';
import { mountDots } from '../dots.js';
import { mountField } from '../field.js';
import { logoSVG, playIntro } from '../logo.js';
import { categoryName, difficulty, glyph, html, prefersReducedMotion, raw } from '../ui.js';
import { commentCount, noticeItem } from './common.js';

const challengeRow = (c) => html`<li><a class="log-row" href="/challenges/${c.id}">
  <span class="status">${categoryName(c.category)}</span>
  <span class="log-row-main">
    <span class="log-row-head"><span class="log-row-title">${c.title}</span>${commentCount(c.comment_count)}</span>
    <span class="log-row-challenge">${c.summary}</span>
  </span>
  ${difficulty(c.difficulty)}
</a></li>`;

// ── 기수 연대기 그래프 ─────────────────────────────
// 지금(▲)에서 출발한 선이 받은·받을 기수를 지나 오른쪽 위로 뻗고, 그 너머는 점선으로 흐려진다.
const W = 1000, H = 320, FUTURE = 3;
const curveY = (x) => H - 34 - 256 * Math.pow(Math.max(0, x - 40) / 960, 1.45);

/** Catmull-Rom 곡선을 3차 베지어 경로로 */
function spline(points) {
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1].toFixed(1)}`;
  }
  return d;
}

function chronicle({ this_year: thisYear, cohorts }) {
  const lastKnown = cohorts.at(-1);
  const future = Array.from({ length: FUTURE }, (_, i) => ({ cohort: lastKnown.cohort + i + 1, year: lastKnown.year + i + 1 }));
  const slots = [...cohorts, ...future];
  const origin = [40, curveY(40)];
  const step = (930 - 230) / (slots.length - 1);
  const pts = slots.map((_, i) => [230 + i * step, curveY(230 + i * step)]);
  const known = pts.slice(0, cohorts.length);
  const past = spline([origin, ...known]);
  const ahead = spline([known.at(-1), ...pts.slice(cohorts.length), [1060, curveY(1060)]]);
  const pos = ([x, y]) => `left:${(x / W) * 100}%;top:${(y / H) * 100}%`;
  const fadeFrom = known.at(-1)[0];

  return html`<div class="chrono">
    <div class="chrono-plot">
      <svg class="chrono-lines" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="chrono-fade" gradientUnits="userSpaceOnUse" x1="${fadeFrom}" y1="0" x2="${W}" y2="0">
            <stop offset="0" stop-color="#000" stop-opacity="0.85"/>
            <stop offset="1" stop-color="#000" stop-opacity="0.3"/>
          </linearGradient>
        </defs>
        ${pts.map(([x, y], i) => raw(`<line class="chrono-tick${i < cohorts.length ? ' is-known' : ''}" x1="${x}" y1="${y + 16}" x2="${x}" y2="${H}"/>`))}
        <path class="chrono-ahead" d="${ahead}" stroke="url(#chrono-fade)"/>
        <path class="chrono-past" d="${past}" pathLength="1"/>
      </svg>
      <span class="chrono-now" style="${pos(origin)}">${glyph('doing')}<span>지금 ${thisYear}</span></span>
      ${pts.map((p, i) => {
        const c = slots[i];
        const isKnown = i < cohorts.length;
        return html`<span class="chrono-node${isKnown ? ' is-known' : ''}" style="${pos(p)};--i:${i}">
          <span class="chrono-dot"></span>
          ${isKnown ? '' : html`<span class="chrono-tag">${c.cohort}기 <span class="chrono-year">${c.year}</span></span>`}
        </span>`;
      })}
    </div>
    ${cohorts.map((c, i) => html`<div class="chrono-card" style="${pos(known[i])}">
      <p class="chrono-cohort">${c.cohort}기</p>
      <dl class="chrono-stats">
        ${c.assigned ? html`<div><dt>회원</dt><dd>${c.members}</dd></div>` : ''}
        <div><dt>풀이 로그</dt><dd>${c.logs}</dd></div>
        <div><dt>해결</dt><dd>${c.solved}</dd></div>
      </dl>
    </div>`)}
  </div>`;
}

const home = {
  section: null,
  title: () => '.log',
  async load() {
    const [chron, logs, challenges, notices, awards] = await Promise.all([get('/chronicle'), get('/logs?limit=8'), get('/challenges'), get('/notices'), get('/awards?limit=20').catch(() => null)]);
    return { chron, logs, challenges, notices, awards };
  },
  render: ({ chron, logs, challenges, notices, awards }) => html`
<section class="hero">
  <canvas class="hero-field" aria-hidden="true"></canvas>
  <div class="hero-inner">
    <h1 class="hero-logo"><button class="logo-replay" type="button" title="로고 다시 조립하기">${raw(logoSVG({ label: '.log' }))}</button></h1>
    <p class="hero-lead" lang="en">Field notes from<br>the engineers of tomorrow.</p>
    <div class="hero-actions">
      <a class="btn btn-primary" href="/challenges">챌린지 고르기</a>
      <a class="btn btn-quiet" href="/logs">풀이 로그 읽기</a>
    </div>
  </div>
  ${logs.length ? html`<div class="tail-f">
    <span class="tail-f-cmd" aria-hidden="true">tail -f .log</span>
    <a class="tail-f-line" href="/logs/${logs[0].id}"><span class="tail-f-text">${logs[0].title}</span></a>
  </div>` : ''}
</section>

<div class="chrono-band">
<canvas class="chrono-field" aria-hidden="true"></canvas>
<section class="section chrono-awards">
  <div class="chrono-col" aria-labelledby="chronicle-h">
    <header class="section-head"><h2 id="chronicle-h">기수 연대기</h2></header>
    ${chronicle(chron)}
  </div>
  <aside class="awards-col" aria-labelledby="awards-h">${awards === null ? html`<div class="awards-panel"><h2 id="awards-h">수상</h2><p class="awards-empty">수상 기록을 불러오지 못했습니다.</p></div>` : awardsPanel(awards)}</aside>
</section>
</div>

<section class="section split">
  <div>
    <header class="section-head row"><h2>최신 챌린지</h2><a class="more" href="/challenges">전체 보기</a></header>
    ${challenges.length
      ? html`<ul class="log-list">${challenges.slice(0, 6).map(challengeRow)}</ul>`
      : html`<p class="empty">아직 챌린지가 없습니다. <a href="/challenges/new">첫 챌린지를 내 보세요.</a></p>`}
  </div>
  <div>
    <header class="section-head row"><h2>공지</h2><a class="more" href="/notices">전체 보기</a></header>
    ${notices.length
      ? html`<ul class="notice-list compact">${notices.slice(0, 4).map(noticeItem)}</ul>`
      : html`<p class="empty">아직 공지가 없습니다.</p>`}
  </div>
</section>`,
  mount(root, { logs }) {
    const reduced = prefersReducedMotion();
    const cleanups = [];

    const canvas = root.querySelector('.hero-field');
    try {
      const stop = mountField(canvas, { reduced });
      if (stop) cleanups.push(stop);
      else canvas.classList.add('no-gl');
    } catch (e) {
      console.warn('배경 효과를 끕니다:', e);
      canvas.classList.add('no-gl');
    }

    const stopDots = mountDots(root.querySelector('.chrono-field'), { reduced });
    if (stopDots) cleanups.push(stopDots);

    const svg = root.querySelector('.hero-logo svg');
    const seen = sessionStorage.getItem('intro') === '1';
    playIntro(svg, { reduced: reduced || seen });
    sessionStorage.setItem('intro', '1');
    root.querySelector('.logo-replay').addEventListener('click', () => playIntro(svg, { reduced }));

    // 연대기: 화면에 들어오면 선을 그린다.
    const chrono = root.querySelector('.chrono');
    if (reduced) chrono.classList.add('is-in');
    else {
      const io = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) {
          chrono.classList.add('is-in');
          io.disconnect();
        }
      }, { threshold: 0.35 });
      io.observe(chrono);
      cleanups.push(() => io.disconnect());
    }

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

export const routes = [[/^\/$/, home]];

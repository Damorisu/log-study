// .log 로고: 원본 캡처를 픽셀 단위로 측정해 옮긴 기하. 좌표 단위는 원본 픽셀(기준선 y=37).
// 애니메이션을 위해 g를 몸통(upper)과 꼬리(tail)로 나눈다. 둘을 합치면 원본과 같다.

export const GEOM = {
  viewBox: '16 10 65 36',
  dot: 'M21.8 30.6 L25.4 37 L18.2 37 Z',
  l: 'M25.2 12 H34.9 V33.6 L38.3 37 H28.5 V15.3 Z',
  // o는 45° 사선 틈으로 갈라진 두 반원. 원 중심 (47.5, 27.5), 반지름 9.5, 틈 0.6
  oA: 'M40.574 34.002 A9.5 9.5 0 0 1 54.002 20.574 Z',
  oB: 'M54.426 20.998 A9.5 9.5 0 0 1 40.998 34.426 Z',
  oCenter: [47.5, 27.5],
  // g 몸통: 원형 그릇(중심 68, 27.2, 반지름 9) + 기둥. 사각 속공간은 마스크로 뚫는다.
  gUpper: 'M69.8 18.38 V19.9 H71.7 V18.4 H78 V28.2 L73.6 32.6 H71.7 V33.9 H69.8 V36.02 A9 9 0 1 1 69.8 18.38 Z',
  gCounter: { x: 65.3, y: 24, w: 6.4, h: 7 },
  gBowlCenter: [68, 27.2],
  // g 꼬리: 체크 표시 모양. 몸통과 맞닿는 곳은 0.2만큼 겹쳐 이음매를 없앤다.
  gTail: 'M71.6 32.4 H73.4 L78.2 37.2 L71.8 43.6 H65.2 L58.9 37.3 H65 L68.4 40.7 L71.6 37.5 Z',
  // 꼬리를 그려 나가는 순서(왼쪽 팔 → 바닥 → 오른쪽 팔 → 기둥)
  gTailStroke: 'M61.4 36.4 L68.45 43.4 L75 36.9 L74.6 31.8',
};

let uid = 0;

/** 로고 SVG 문자열. 애니메이션할 조각마다 data-part를 붙인다. */
export function logoSVG({ label = '.log' } = {}) {
  const id = `lg${++uid}`;
  const c = GEOM.gCounter;
  return `<svg class="logo" viewBox="${GEOM.viewBox}" role="img" aria-label="${label}">
  <defs>
    <mask id="${id}c" maskUnits="userSpaceOnUse" x="16" y="10" width="65" height="36">
      <rect x="16" y="10" width="65" height="36" fill="#fff"/>
      <rect data-part="counter" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" fill="#000"/>
    </mask>
    <mask id="${id}t" maskUnits="userSpaceOnUse" x="16" y="10" width="65" height="36">
      <path data-part="tailStroke" d="${GEOM.gTailStroke}" pathLength="1" stroke-dasharray="1 1"
        fill="none" stroke="#fff" stroke-width="9" stroke-linejoin="miter" stroke-linecap="square"/>
    </mask>
  </defs>
  <g fill="currentColor">
    <path data-part="l" d="${GEOM.l}"/>
    <path data-part="oA" d="${GEOM.oA}"/>
    <path data-part="oB" d="${GEOM.oB}"/>
    <path data-part="gUpper" d="${GEOM.gUpper}" mask="url(#${id}c)"/>
    <path data-part="gTail" d="${GEOM.gTail}" mask="url(#${id}t)"/>
    <path data-part="dot" d="${GEOM.dot}"/>
  </g>
</svg>`;
}

// ── 이징 ─────────────────────────────────────────
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const ease = {
  outExpo: (t) => (t === 1 ? 1 : 1 - 2 ** (-10 * t)),
  outCubic: (t) => 1 - (1 - t) ** 3,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  outBack: (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2,
  outBounce: (t) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
};

/**
 * 조립 애니메이션. 각 조각의 SVG transform 속성을 rAF로 직접 계산한다
 * (CSS transform-origin의 SVG 기준 상자 차이를 피하려고).
 * l이 기준선에서 솟고 → o 두 쪽이 돌며 맞물리고 → g가 서고 속공간이 뚫리고
 * → 꼬리(체크)가 그려지고 → 점(▲)이 떨어져 커서처럼 깜박인다.
 */
export function playIntro(svg, { reduced = false } = {}) {
  const part = (name) => svg.querySelector(`[data-part="${name}"]`);
  const p = {
    l: part('l'), oA: part('oA'), oB: part('oB'), gUpper: part('gUpper'),
    counter: part('counter'), tailStroke: part('tailStroke'), dot: part('dot'),
  };
  const [ocx, ocy] = GEOM.oCenter;
  const [gcx, gcy] = GEOM.gBowlCenter;
  const c = GEOM.gCounter;
  const ccx = c.x + c.w / 2, ccy = c.y + c.h / 2;
  const N = Math.SQRT1_2; // 사선(/)의 법선 방향 (N, N)

  const tracks = [
    { el: p.l, at: 60, dur: 620, ease: ease.outExpo, apply: (el, e) => {
      el.setAttribute('transform', `translate(0 ${37 * (1 - e)}) scale(1 ${Math.max(e, 0.0001)})`);
    } },
    { el: p.oA, at: 200, dur: 760, ease: ease.outCubic, apply: (el, e) => {
      const d = 14 * (1 - e);
      el.setAttribute('transform', `translate(${-N * d} ${-N * d}) rotate(${-140 * (1 - e)} ${ocx} ${ocy})`);
      el.style.opacity = clamp01(e * 3);
    } },
    { el: p.oB, at: 200, dur: 760, ease: ease.outCubic, apply: (el, e) => {
      const d = 14 * (1 - e);
      el.setAttribute('transform', `translate(${N * d} ${N * d}) rotate(${-140 * (1 - e)} ${ocx} ${ocy})`);
      el.style.opacity = clamp01(e * 3);
    } },
    { el: p.gUpper, at: 420, dur: 620, ease: ease.outBack, apply: (el, e) => {
      const s = 0.55 + 0.45 * e;
      el.setAttribute('transform', `translate(${gcx} ${gcy}) scale(${s}) translate(${-gcx} ${-gcy})`);
      el.style.opacity = clamp01(e * 2.5);
    } },
    { el: p.counter, at: 760, dur: 380, ease: ease.outBack, apply: (el, e) => {
      el.setAttribute('transform', `translate(${ccx} ${ccy}) scale(${Math.max(e, 0.0001)}) translate(${-ccx} ${-ccy})`);
    } },
    { el: p.tailStroke, at: 980, dur: 460, ease: ease.inOutCubic, apply: (el, e) => {
      el.setAttribute('stroke-dashoffset', String(1 - e));
    } },
    { el: p.dot, at: 1180, dur: 560, ease: ease.outBounce, apply: (el, e) => {
      el.setAttribute('transform', `translate(0 ${-26 * (1 - e)})`);
      el.style.opacity = clamp01(e * 4);
    } },
  ];
  const total = Math.max(...tracks.map((t) => t.at + t.dur));

  const settle = () => {
    for (const t of tracks) t.apply(t.el, 1);
    svg.classList.add('is-built');
  };
  if (reduced) {
    settle();
    return;
  }
  svg.classList.remove('is-built');
  for (const t of tracks) t.apply(t.el, 0);

  const t0 = performance.now();
  const frame = (now) => {
    const elapsed = now - t0;
    for (const t of tracks) t.apply(t.el, t.ease(clamp01((elapsed - t.at) / t.dur)));
    if (elapsed < total) requestAnimationFrame(frame);
    else {
      settle();
    }
  };
  requestAnimationFrame(frame);
}

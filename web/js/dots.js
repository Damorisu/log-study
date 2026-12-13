const PITCH = 8;
const MAGNET = { radius: 220, strength: 0.24, smoothing: 0.08 };
const RIBBON = ['#bdbdbd', '#9a9a9a', '#777777', '#2433ff'];
const MIN_RIBBON = 170;

const rand = (min, max) => min + Math.random() * (max - min);

export function mountDots(canvas, { reduced }) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const host = canvas.parentElement;
  const rootStyle = getComputedStyle(document.documentElement);
  let ink = '', foot = 0, width = 0, height = 0, fadeHeight = 0, grid = [], ribbon = [], floor = 0, room = 0, time = 0, ease = 0;
  const pointer = { active: false, clientX: 0, clientY: 0, x: 0, y: 0 };

  const measureRibbon = (box) => {
    const plot = host.querySelector('.chrono-plot').getBoundingClientRect();
    const aside = host.querySelector('.awards-col').getBoundingClientRect();
    if (aside.top >= plot.bottom) return false;
    const bottom = height - 12;
    floor = Math.min(plot.bottom - box.top + 28, bottom - MIN_RIBBON);
    room = bottom - floor;
    return true;
  };

  const build = () => {
    ink = rootStyle.getPropertyValue('--ink').trim();
    foot = parseFloat(rootStyle.getPropertyValue('--hero-foot'));
    const box = host.getBoundingClientRect();
    width = Math.round(box.width);
    height = Math.round(box.height);
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const padding = parseFloat(getComputedStyle(host.querySelector('.section')).paddingTop) || 0;
    fadeHeight = Math.min(130, Math.max(56, padding * 0.9));
    grid = [];
    for (let offset = PITCH / 2, row = 0; offset < fadeHeight; offset += PITCH, row++) {
      const y = foot + offset;
      const depth = offset / fadeHeight;
      for (let x = row % 2 ? PITCH / 2 : 0; x < width - y; x += PITCH)
        grid.push({ x, y, depth, phase: rand(0, Math.PI * 2), mx: 0, my: 0 });
    }
    ribbon = Array.from({ length: RIBBON.length }, () => []);
    if (!measureRibbon(box)) return;
    const count = Math.round(Math.min(6500, Math.max(1800, (width * room) / 70)));
    for (let i = 0; i < count; i++) {
      const u = Math.random();
      if (Math.random() > Math.min(1, u / 0.12)) continue;
      const loose = Math.random() < 0.16;
      const group = loose ? 0 : Math.random() < 0.012 ? 3 : Math.random() < 0.6 ? 1 : 2;
      const scatter = loose ? 0.06 : 0.01;
      ribbon[group].push({ u, v: rand(-1, 1), jx: rand(-scatter, scatter) / 3, jy: rand(-scatter, scatter), mx: 0, my: 0 });
    }
  };

  const attract = (pt, x, y) => {
    let tx = 0, ty = 0;
    if (pointer.active) {
      const dx = pointer.x - x, dy = pointer.y - y, distance = Math.hypot(dx, dy);
      if (distance > 0 && distance < MAGNET.radius) {
        const move = distance * MAGNET.strength * (1 - distance / MAGNET.radius);
        tx = (dx / distance) * move;
        ty = (dy / distance) * move;
      }
    }
    pt.mx += (tx - pt.mx) * ease;
    pt.my += (ty - pt.my) * ease;
  };

  const draw = () => {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = ink;
    ctx.beginPath();
    for (const pt of grid) {
      attract(pt, pt.x, pt.y);
      const r = PITCH * 0.62 * Math.pow(1 - pt.depth, 1.7) * (0.9 + 0.1 * Math.sin(time * 1.6 + pt.phase));
      if (r < 0.35) continue;
      const x = pt.x + pt.mx, y = pt.y + pt.my;
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
    ctx.fill();
    const radius = Math.max(0.8, Math.min(1.3, width / 1300));
    ribbon.forEach((group, g) => {
      ctx.fillStyle = RIBBON[g];
      ctx.beginPath();
      for (const pt of group) {
        const { u, v } = pt;
        const fold = u * 7.4 + v * 2.6 + time;
        const ripple = u * 13 - v * 4.2 - time * 0.7;
        const x = width * (-0.04 + u * 1.08 + Math.sin(v * 4.1 + u * 4.7 + time * 0.45) * 0.03 + pt.jx);
        const y = floor + room * (0.62 - 0.34 * Math.pow(u, 1.3) + v * 0.2 + Math.sin(fold) * 0.12 + Math.cos(ripple) * 0.05 + pt.jy);
        attract(pt, x, y);
        const px = x + pt.mx, py = y + pt.my;
        if (px < -2 || px > width + 2 || py < -2 || py > height + 2) continue;
        ctx.moveTo(px + radius, py);
        ctx.arc(px, py, radius, 0, Math.PI * 2);
      }
      ctx.fill();
    });
  };

  const locate = () => {
    if (!pointer.active) return;
    const box = canvas.getBoundingClientRect();
    if (pointer.clientX < box.left || pointer.clientX > box.right || pointer.clientY < box.top || pointer.clientY > box.bottom) {
      pointer.active = false;
      return;
    }
    pointer.x = pointer.clientX - box.left;
    pointer.y = pointer.clientY - box.top;
  };

  const rebuild = () => { build(); draw(); };
  let resizeFrame = 0;
  const ro = new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(rebuild);
  });
  ro.observe(host);

  build();
  if (reduced) {
    draw();
    return () => {
      cancelAnimationFrame(resizeFrame);
      ro.disconnect();
    };
  }

  const onMove = (event) => {
    if (event.pointerType !== 'mouse') return;
    pointer.active = true;
    pointer.clientX = event.clientX;
    pointer.clientY = event.clientY;
  };
  const onLeave = () => { pointer.active = false; };
  host.addEventListener('pointermove', onMove, { passive: true });
  host.addEventListener('pointerleave', onLeave);
  window.addEventListener('blur', onLeave);

  let raf = 0, last = 0, visible = true;
  const loop = (now) => {
    raf = 0;
    if (!visible || document.hidden) return;
    if (last && now - last < 30) {
      raf = requestAnimationFrame(loop);
      return;
    }
    const delta = last ? Math.min(now - last, 50) : 33;
    last = now;
    time += delta * 0.00022;
    ease = 1 - Math.pow(1 - MAGNET.smoothing, delta / 16.667);
    locate();
    draw();
    raf = requestAnimationFrame(loop);
  };
  const start = () => { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } };
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) start();
  });
  io.observe(host);
  const onVisibility = () => { if (!document.hidden) start(); };
  document.addEventListener('visibilitychange', onVisibility);
  start();

  return () => {
    if (raf) cancelAnimationFrame(raf);
    cancelAnimationFrame(resizeFrame);
    io.disconnect();
    ro.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    host.removeEventListener('pointermove', onMove);
    host.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
  };
}

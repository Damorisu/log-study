export function startLoop(target, onFrame) {
  let raf = 0, last = 0, visible = true;
  const loop = (now) => {
    raf = 0;
    if (!visible || document.hidden) return;
    if (onFrame(now, last) !== false) last = now;
    raf = requestAnimationFrame(loop);
  };
  const start = () => { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } };
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) start();
  });
  io.observe(target);
  const onVisibility = () => { if (!document.hidden) start(); };
  document.addEventListener('visibilitychange', onVisibility);
  start();
  return () => {
    if (raf) cancelAnimationFrame(raf);
    io.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
  };
}

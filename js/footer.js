(() => {
  'use strict';

  const footer = document.querySelector('.mb-footer');
  if (!footer) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window)) {
    footer.classList.add('mb-footer--anim', 'is-in');
    return;
  }

  footer.classList.add('mb-footer--anim');

  const curve = footer.querySelector('.mb-footer__curve');
  const line = curve?.querySelector('.mb-footer__curve-line');
  const fill = curve?.querySelector('path:not(.mb-footer__curve-line)');

  const points = 8;
  const cycle = 12000;
  const drawDelay = 1650;

  const wavePath = phase => {
    const pts = [];
    for (let i = 0; i <= points; i++) {
      const t = i / points;
      const envelope = Math.sin(t * Math.PI);
      const y = 58 - Math.sin(phase + t * Math.PI * 2) * 26 * envelope;
      pts.push([t * 1440, y]);
    }

    let d = `M${pts[0][0]},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < points; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(points, i + 2)];
      const c1x = p1[0] + (p2[0] - p0[0]) / 6;
      const c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6;
      const c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return d;
  };

  let raf = 0;
  let startedAt = 0;

  const tick = now => {
    if (!startedAt) startedAt = now;
    const elapsed = now - startedAt;

    if (elapsed >= drawDelay && line && fill) {
      const phase = ((elapsed - drawDelay) / cycle) * Math.PI * 2;
      const d = wavePath(phase);
      const body = d.replace(/^M[^C]*/, '');
      const firstY = d.slice(1, d.indexOf('C')).split(',')[1];
      line.setAttribute('d', d);
      fill.setAttribute('d', `M0,120 L0,${firstY}${body} L1440,120 Z`);
    }

    raf = requestAnimationFrame(tick);
  };

  const start = () => {
    if (raf) return;
    startedAt = 0;
    raf = requestAnimationFrame(tick);
  };

  const stop = () => {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
  };

  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        footer.classList.add('is-in');
        start();
      } else {
        stop();
      }
    });
  }, { threshold: 0.01, rootMargin: '0px 0px -4% 0px' });

  io.observe(footer);
})();

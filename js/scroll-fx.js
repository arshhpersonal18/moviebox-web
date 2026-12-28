(() => {
  'use strict';

  const root = document.documentElement;
  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isQuiet = () => root.dataset.perf === 'on' || mqReduce.matches;

  /* 1. GPU scroll-linked progress rail + back-to-top ring */
  let rail = document.querySelector('.mb-scroll-rail');
  if (!rail) {
    rail = document.createElement('div');
    rail.className = 'mb-scroll-rail';
    rail.setAttribute('aria-hidden', 'true');
    document.body.appendChild(rail);
  }

  let topBtn = document.querySelector('.mb-scroll-top');
  if (!topBtn) {
    topBtn = document.createElement('button');
    topBtn.type = 'button';
    topBtn.className = 'mb-scroll-top';
    topBtn.setAttribute('aria-label', 'Scroll back to top');
    topBtn.innerHTML =
      '<svg class="ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20"/></svg>' +
      '<span aria-hidden="true" style="font-size:16px;line-height:1">&#8593;</span>';
    topBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: isQuiet() ? 'auto' : 'smooth' });
    });
    document.body.appendChild(topBtn);
  }

  const hero = document.querySelector('.hero');
  let rafId = 0;
  const onScroll = () => {
    rafId = 0;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const p = Math.min(1, Math.max(0, window.scrollY / max));
    root.style.setProperty('--mb-scroll-p', p.toFixed(4));
    topBtn.classList.toggle('is-visible', window.scrollY > 360);

    if (hero && !isQuiet()) {
      const shift = Math.max(-140, -window.scrollY * 0.14);
      root.style.setProperty('--mb-hero-shift', `${shift.toFixed(1)}px`);
    }
  };
  addEventListener('scroll', () => {
    if (!rafId) rafId = requestAnimationFrame(onScroll);
  }, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  onScroll();

  /* 2. Hero MOVIEBOX poster-wrap interaction (parallax + touch/keyboard toggle) */
  function initHeroWordmark() {
    const wrap = document.getElementById('hero-wordmark-wrap');
    const target = document.getElementById('hero-wordmark');
    if (!wrap || !target) return;

    const resetParallax = () => {
      wrap.style.setProperty('--wm-px', '0');
      wrap.style.setProperty('--wm-py', '0');
    };

    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      target.addEventListener('pointermove', (e) => {
        if (isQuiet()) return;
        const r = target.getBoundingClientRect();
        const nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1));
        const ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1));
        wrap.style.setProperty('--wm-px', nx.toFixed(3));
        wrap.style.setProperty('--wm-py', ny.toFixed(3));
      }, { passive: true });
      target.addEventListener('pointerleave', resetParallax, { passive: true });
    }

    target.addEventListener('click', (e) => {
      if (window.matchMedia('(hover: none)').matches) {
        wrap.classList.toggle('is-wrapped');
        e.preventDefault();
      }
    });
    target.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        wrap.classList.toggle('is-wrapped');
      } else if (e.key === 'Escape') {
        wrap.classList.remove('is-wrapped');
      }
    });
    document.addEventListener('click', (e) => {
      if (!wrap.contains(e.target)) wrap.classList.remove('is-wrapped');
    }, { passive: true });
  }

  /* 3. Circular View Transition theme ripple */
  document.addEventListener('click', (e) => {
    const btn = e.target.closest?.('#theme-toggle, #wb-theme-btn, [data-theme-toggle]');
    if (!btn) return;
    if (!isQuiet()) {
      btn.classList.remove('theme-spin');
      void btn.offsetWidth;
      btn.classList.add('theme-spin');
    }
    if (!document.startViewTransition || isQuiet()) return;
    const x = e.clientX || window.innerWidth / 2;
    const y = e.clientY || 32;
    const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    root.classList.add('theme-ripple');
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 520, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', pseudoElement: '::view-transition-new(root)' }
    )?.finished?.finally(() => root.classList.remove('theme-ripple'));
    setTimeout(() => root.classList.remove('theme-ripple'), 700);
  }, { passive: true });

  /* 4. Card hover highlight skipped in favor of hairline borders */

  /* 5. Staggered scroll reveals + odometer counters */
  const AUTO = [
    '.highlight', '.journey__step', '.install__step', '.release', '.screen-card',
    '.legal-hub-card', '.legal-paper', '.legal-toc', '.panel', '.req-box', '.qa',
    '.spotlight__card', '.dev-stage', '.server-tile', '.cine-section',
    '.platform-card', '.feature-card', '.download-card', '.continue-card', '.sim-card'
  ].join(',');

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('sfx-in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });

    const enhance = scope => {
      const nodes = scope.matches?.(AUTO) ? [scope] : [];
      if (scope.querySelectorAll) nodes.push(...scope.querySelectorAll(AUTO));
      nodes.forEach((el, index) => {
        if (el.hasAttribute('data-reveal') || el.classList.contains('sfx-reveal')) return;
        if (el.closest('[hidden]')) return;
        el.style.setProperty('--sfx-i', String(index % 6));
        el.classList.add('sfx-reveal');
        if (isQuiet()) el.classList.add('sfx-in');
        else io.observe(el);
      });
    };
    enhance(document);

    const mo = new MutationObserver(mutations => {
      mutations.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) enhance(n); }));
    });
    mo.observe(document.body, { childList: true, subtree: true });

    /* Odometer counter animation for numeric proof cells */
    const counterIO = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        counterIO.unobserve(entry.target);
        if (isQuiet()) return;
        const el = entry.target;
        const raw = el.textContent.trim();
        const m = raw.match(/^([^\d]*)(\d[\d,]*(?:\.\d+)?)(.*)$/);
        if (!m) return;
        const [, prefix, numStr, suffix] = m;
        const target = parseFloat(numStr.replace(/,/g, ''));
        if (!Number.isFinite(target) || target <= 0 || target > 1e8) return;
        const isFloat = numStr.includes('.');
        const decimals = isFloat ? (numStr.split('.')[1] || '').length : 0;
        const start = performance.now();
        const dur = 750;
        const step = now => {
          const t = Math.min(1, (now - start) / dur);
          const ease = 1 - Math.pow(1 - t, 3);
          const val = target * ease;
          const formatted = isFloat
            ? val.toFixed(decimals)
            : Math.round(val).toLocaleString();
          el.textContent = prefix + formatted + suffix;
          if (t < 1) requestAnimationFrame(step);
          else el.textContent = raw;
        };
        requestAnimationFrame(step);
      });
    }, { threshold: 0.4 });
    document.querySelectorAll('.live-proof__grid dd, [data-count-up]').forEach(el => counterIO.observe(el));
  }

  /* 6. Interactive particle canvas footer wordmark (inside footer, above "made by Arshh") */
  function initWordmark(text) {
    if (document.getElementById('mb-wordmark')) return;
    const footer = document.querySelector('.mb-footer, footer');
    if (!footer) return;

    const band = document.createElement('div');
    band.id = 'mb-wordmark';
    band.setAttribute('aria-hidden', 'true');
    band.innerHTML =
      '<div class="mb-wm-stage">' +
      '<canvas class="mb-wm-canvas"></canvas>' +
      `<span class="mb-wm-fallback">${text}</span>` +
      '</div>';

    const made = footer.querySelector('.mb-footer__made');
    if (made && made.parentNode) {
      made.parentNode.insertBefore(band, made);
    } else {
      footer.appendChild(band);
    }

    const stage = band.querySelector('.mb-wm-stage');
    const canvas = band.querySelector('.mb-wm-canvas');
    const ctx = canvas.getContext?.('2d');
    if (!ctx || isQuiet()) {
      band.classList.add('is-fallback');
      return;
    }

    let width = 0, height = 0, dpr = 1, particles = [], raf = 0, active = false;
    const pointer = { x: -9999, y: -9999 };

    function build() {
      const rect = stage.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const off = document.createElement('canvas');
      off.width = width;
      off.height = height;
      const octx = off.getContext('2d');
      const fs = Math.min(height * 0.82, width * 0.175);
      octx.font = `900 ${fs}px "Inter", system-ui, -apple-system, sans-serif`;
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.fillStyle = '#fff';
      octx.fillText(text, width / 2, height * 0.54);

      const data = octx.getImageData(0, 0, width, height).data;
      const gap = width < 640 ? 5 : 6;
      particles = [];
      for (let y = 0; y < height; y += gap) {
        for (let x = 0; x < width; x += gap) {
          if (data[(y * width + x) * 4 + 3] > 140) {
            particles.push({ ox: x, oy: y, x, y, vx: 0, vy: 0, r: gap * 0.28 + Math.random() * 0.7 });
          }
        }
      }
    }

    function draw() {
      raf = 0;
      if (!active || isQuiet()) return;
      ctx.clearRect(0, 0, width, height);
      const isLight = root.getAttribute('data-theme') === 'light';
      ctx.fillStyle = isLight ? 'rgba(14,16,22,0.78)' : 'rgba(220,242,255,0.82)';

      const radius = 92;
      const r2 = radius * radius;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < r2 && d2 > 0.1) {
          const d = Math.sqrt(d2);
          const f = (1 - d / radius) * 5.2;
          p.vx += (dx / d) * f;
          p.vy += (dy / d) * f;
        }
        p.vx += (p.ox - p.x) * 0.08;
        p.vy += (p.oy - p.y) * 0.08;
        p.vx *= 0.82;
        p.vy *= 0.82;
        p.x += p.vx;
        p.y += p.vy;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    }

    stage.addEventListener('pointermove', e => {
      const r = stage.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
    }, { passive: true });
    stage.addEventListener('pointerleave', () => { pointer.x = -9999; pointer.y = -9999; }, { passive: true });

    const vis = new IntersectionObserver(entries => {
      active = entries[0]?.isIntersecting && !isQuiet();
      if (active && !raf) raf = requestAnimationFrame(draw);
    }, { threshold: 0.05 });
    vis.observe(band);

    let resizeTimer = 0;
    addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { if (!isQuiet()) build(); }, 180);
    }, { passive: true });

    document.addEventListener('moviebox:perf', e => {
      const off = !!e.detail?.on;
      band.classList.toggle('is-fallback', off);
      active = !off;
      if (active) { build(); if (!raf) raf = requestAnimationFrame(draw); }
    });

    build();
  }

  const startAll = () => {
    initHeroWordmark();
    initWordmark('MOVIEBOX');
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startAll, { once: true });
  } else {
    startAll();
  }
})();

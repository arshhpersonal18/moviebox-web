(() => {
  'use strict';

  const TMDB_PROXY = '/api/tmdb';
  const TMDB_IMG = 'https://image.tmdb.org/t/p';
  const FALLBACK_POSTER = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 300'%3E%3Crect width='200' height='300' fill='%23101216'/%3E%3Crect x='65' y='115' width='70' height='70' rx='12' fill='none' stroke='%2300D2FF' stroke-width='4'/%3E%3Cpath d='M92 135v30l24-15z' fill='%2300D2FF'/%3E%3C/svg%3E";

  const APP_CONFIG = {
    version: '2.1.0',
    releaseDate: '2026-12-18',
    apkSize: '11.05 MB (Release)',
    directApkUrl: 'https://github.com/arshhpersonal18/moviebox-app/releases/download/v2.1.0/app-release.apk',
    sha256: 'AF5CB30A49F83DF3DDE3CCE4165EB01746BC7F80B8D2BFADD8015429B6BAB8CF',
    requirements: [
      { label: 'Minimum Android', value: 'Android 8.0 Oreo (API 26)+' },
      { label: 'Architecture', value: 'arm64-v8a · armeabi-v7a · x86_64' },
      { label: 'APK Size', value: '11.05 MB (Release APK)' },
      { label: 'Permissions', value: 'android.permission.INTERNET only' },
      { label: 'Connectivity', value: 'Active Wi-Fi or mobile data' },
      { label: 'Free Storage', value: '~35 MB (app + image cache)' }
    ],
    windows: {
      version: '2.1.0',
      installerSize: '~287 MB',
      sha256: '322D611A31CE6B7F2D190E07F3DDC21BF55EFD4D50095D7AB468ADE5D0381D09'
    }
  };

  const SCREEN_DATA = {
    home: { title: 'Home Screen', subtitle: 'MovieboxLogo + Trending, Popular & Genre Discovery', desc: 'Displays the Moviebox vector mark, Trending Today, Popular Movies, Top-Rated Series, Popular Series, and horizontal Movie/TV genre chips that open paginated genre grids.' },
    detail: { title: 'Movie & Series Details', subtitle: 'Backdrop, Runtime, Seasons, Cast & Similar Titles', desc: 'Shows full-bleed backdrop art, TMDB rating, year, runtime, Play Now and Save actions, full cast horizontal strip, TV season/episode picker, and similar title recommendations.' },
    search: { title: 'Search Interface', subtitle: 'Debounced Multi-Search & Local Query History', desc: 'Searches TMDB films and TV series as you type with instant poster grid results powered by BoxWithConstraints for both phones and tablets, plus recent local search chips.' },
    player: { title: 'Player Interface', subtitle: 'Hardened WebView + 12 Switchable Sources', desc: 'Fullscreen in-app WebView with ad-popup blocking, landscape lock, and a 12-source mirror strip. Subtitles and audio tracks come from whichever provider you pick, and Picture-in-Picture is not implemented.' },
    settings: { title: 'Settings & Developer Screen', subtitle: 'Default Mirror, Update Notifier & Local Privacy Controls', desc: 'Lets you pick your default mirror route, run Check for Updates for new signed APKs, clear watch history, recent searches, or favourites, and inspect developer info.' }
  };

  const html = document.documentElement;
  const body = document.body;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(hover: none), (pointer: coarse)').matches;

  /* ---------- Toast Notification Engine ---------- */
  const toastRegion = document.getElementById('toast-region');
  function showToast(msg) {
    if (!toastRegion) return;
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    toastRegion.appendChild(t);
    setTimeout(() => {
      t.style.opacity = '0';
      setTimeout(() => t.remove(), 260);
    }, 2600);
  }

  /* ---------- Live Clock & Network Status ---------- */
  const clockEl = document.getElementById('live-clock');
  if (clockEl) {
    const pad2 = n => String(n).padStart(2, '0');
    let fmt = null;
    try { fmt = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }); } catch {}
    const tickClock = () => {
      const now = new Date();
      try {
        clockEl.textContent = fmt ? fmt.format(now) : `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
      } catch {
        clockEl.textContent = `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
      }
      clockEl.setAttribute('datetime', now.toISOString());
    };
    tickClock();
    setInterval(tickClock, 1000);
  }

  const netEl = document.getElementById('net-status');
  function syncNetwork() {
    if (!netEl) return;
    netEl.hidden = navigator.onLine;
  }
  addEventListener('online', () => { syncNetwork(); showToast('Back online'); });
  addEventListener('offline', () => { syncNetwork(); showToast('Connection lost'); });
  syncNetwork();

  /* ---------- Dynamic Trending Now Spotlight ---------- */
  let spotlightItem = { id: 1061474, type: 'movie', title: 'The Odyssey', year: '2026', poster: null };
  document.getElementById('spotlight-watch')?.addEventListener('click', () => {
    location.href = `watch.html?watch=${spotlightItem.type}:${spotlightItem.id}`;
  });
  document.getElementById('spotlight-inspect')?.addEventListener('click', () => {
    openMediaModal(spotlightItem.type, spotlightItem.id);
  });
  document.getElementById('spotlight-save')?.addEventListener('click', e => {
    const added = toggleWatchlist(spotlightItem);
    e.currentTarget.textContent = added ? '✓ Saved to Watchlist' : '♡ Save to Watchlist';
  });

  /* ---------- Cinematic Preloader (0 -> 100%, under 1s) ---------- */
  (() => {
    const preloader = document.getElementById('preloader');
    const fill = document.getElementById('preloader-fill');
    const pct = document.getElementById('preloader-pct');
    const label = document.getElementById('preloader-label');

    if (!preloader) { html.classList.add('loaded'); return; }
    if (reduced) {
      fill.style.width = '100%';
      pct.innerHTML = '100<span>%</span>';
      label.textContent = 'Ready';
      preloader.setAttribute('aria-valuenow', '100');
      requestAnimationFrame(() => {
        preloader.classList.add('is-exit');
        html.classList.add('loaded');
        setTimeout(() => preloader.remove(), 450);
      });
      return;
    }

    const stages = [
      { until: 0.30, from: 0, to: 35, ease: t => 1 - Math.pow(1 - t, 3) },
      { until: 0.68, from: 35, to: 74, ease: t => t },
      { until: 0.88, from: 74, to: 92, ease: t => t * t },
      { until: 1.00, from: 92, to: 100, ease: t => 1 - Math.pow(1 - t, 2) }
    ];
    const labels = [
      { at: 0, text: 'Booting projector' },
      { at: 25, text: 'Fetching catalogue' },
      { at: 50, text: 'Calibrating reels' },
      { at: 72, text: 'Syncing sources' },
      { at: 92, text: 'Ready' }
    ];

    const DURATION = 900;
    const start = performance.now();
    let lastShown = -1;
    let lastLabelIdx = 0;

    function computeProgress(t) {
      const norm = Math.min(t, 1);
      for (let i = 0; i < stages.length; i++) {
        const s = stages[i];
        if (norm <= s.until) {
          const prevUntil = stages[i - 1]?.until ?? 0;
          const prevTo = stages[i - 1]?.to ?? 0;
          const localT = (norm - prevUntil) / (s.until - prevUntil);
          return Math.round(prevTo + (s.to - prevTo) * s.ease(localT));
        }
      }
      return 100;
    }

    function setLabel(text) {
      label.classList.add('is-swapping');
      setTimeout(() => {
        label.textContent = text;
        label.classList.remove('is-swapping');
      }, 180);
    }

    function tick(now) {
      const t = Math.min((now - start) / DURATION, 1);
      const progress = computeProgress(t);
      if (progress !== lastShown) {
        fill.style.width = progress + '%';
        pct.innerHTML = progress + '<span>%</span>';
        preloader.setAttribute('aria-valuenow', String(progress));
        lastShown = progress;
      }
      while (lastLabelIdx < labels.length - 1 && progress >= labels[lastLabelIdx + 1].at) {
        lastLabelIdx++;
        setLabel(labels[lastLabelIdx].text);
      }
      if (progress < 100) requestAnimationFrame(tick);
      else finish();
    }

    function finish() {
      setLabel('Ready');
      setTimeout(() => {
        preloader.classList.add('is-exit');
        html.classList.add('loaded');
        setTimeout(() => preloader.remove(), 1200);
      }, 380);
    }

    requestAnimationFrame(() => requestAnimationFrame(tick));
  })();

  /* ---------- Custom Cursor ---------- */
  const dot = document.getElementById('cursor-dot');
  const ring = document.getElementById('cursor-ring');
  if (!touch && !reduced && dot && ring) {
    let cx = -100, cy = -100, rx = -100, ry = -100, active = false;
    addEventListener('mousemove', e => {
      cx = e.clientX; cy = e.clientY;
      if (!active) { active = true; rx = cx; ry = cy; body.classList.add('has-cursor'); }
      dot.style.transform = `translate3d(${cx}px,${cy}px,0) translate(-50%,-50%)`;
    }, { passive: true });

    document.addEventListener('mouseover', e => {
      const modeEl = e.target.closest('[data-cursor]');
      ring.dataset.mode = modeEl ? modeEl.dataset.cursor : '';
      ring.classList.toggle('is-hover', !!e.target.closest('a, button, .poster-card, .strip__frame, .screen-card'));
    });

    (function loopCursor() {
      rx += (cx - rx) * 0.18;
      ry += (cy - ry) * 0.18;
      ring.style.transform = `translate3d(${rx.toFixed(1)}px,${ry.toFixed(1)}px,0) translate(-50%,-50%)`;
      requestAnimationFrame(loopCursor);
    })();
  }

  /* ---------- Microinteractions ---------- */
  document.querySelectorAll('.btn--primary').forEach(btn => {
    btn.addEventListener('pointerdown', e => {
      if (reduced) return;
      const r = btn.getBoundingClientRect();
      const s = Math.max(r.width, r.height);
      const ripple = document.createElement('span');
      ripple.className = 'ripple';
      ripple.style.left = (e.clientX - r.left) + 'px';
      ripple.style.top = (e.clientY - r.top) + 'px';
      ripple.style.width = ripple.style.height = s + 'px';
      btn.appendChild(ripple);
      ripple.addEventListener('animationend', () => ripple.remove());
    });
  });

  function attachTilt(el, targetSelector) {
    if (touch || reduced) return;
    const target = targetSelector ? el.querySelector(targetSelector) : el;
    if (!target) return;
    el.addEventListener('pointermove', e => {
      const r = target.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const x = px - 0.5, y = py - 0.5;
      target.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      target.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      target.style.transform = `perspective(700px) rotateY(${(x * 8).toFixed(2)}deg) rotateX(${(-y * 8).toFixed(2)}deg) scale(1.03)`;
      target.style.boxShadow = `${(-x * 20).toFixed(1)}px ${(-y * 20).toFixed(1)}px 32px rgba(0,0,0,0.45)`;
    });
    el.addEventListener('pointerleave', () => {
      target.style.transform = '';
      target.style.boxShadow = '';
    });
  }
  document.querySelectorAll('[data-tilt]').forEach(el => attachTilt(el));

  document.querySelectorAll('.nav__links a').forEach(a => {
    a.addEventListener('pointerenter', e => {
      const r = a.getBoundingClientRect();
      a.style.setProperty('--origin', (e.clientX < r.left + r.width / 2 ? '0%' : '100%') + ' 50%');
    });
  });

  if (!touch && !reduced) {
    document.querySelectorAll('[data-magnetic]').forEach(btn => {
      btn.addEventListener('mousemove', e => {
        const r = btn.getBoundingClientRect();
        btn.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.28).toFixed(1)}px,${((e.clientY - r.top - r.height / 2) * 0.32).toFixed(1)}px)`;
      });
      btn.addEventListener('mouseleave', () => { btn.style.transform = ''; });
    });
  }

  /* ---------- Interactive Mockup Channel Switcher & Rail Keyboard Nav ---------- */
  const mockSources = document.getElementById('mock-sources');
  if (mockSources && !reduced) {
    setInterval(() => {
      const spans = [...mockSources.querySelectorAll('span')];
      const cur = spans.findIndex(s => s.classList.contains('active'));
      const next = (cur + 1) % spans.length;
      spans.forEach(s => s.classList.remove('active', 'is-switching'));
      spans[next].classList.add('active', 'is-switching');
    }, 3200);
  }

  const rail = document.querySelector('.showcase__rail');
  rail?.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') rail.scrollBy({ left: 280, behavior: 'smooth' });
    if (e.key === 'ArrowLeft') rail.scrollBy({ left: -280, behavior: 'smooth' });
  });

  document.querySelectorAll('.showcase__toggle [data-device]').forEach(btn => {
    btn.addEventListener('click', () => {
      const isTablet = btn.dataset.device === 'tablet';
      rail?.classList.toggle('is-tablet', isTablet);
      document.querySelectorAll('.showcase__toggle [data-device]').forEach(b => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
    });
  });

  /* ---------- Copy SHA & Web Crypto Local APK Verifier ---------- */
  const shaEl = document.getElementById('dl-sha');
  if (shaEl) {
    const copySha = () => {
      navigator.clipboard?.writeText(shaEl.textContent.trim());
      shaEl.classList.add('is-copied');
      showToast('SHA-256 copied to clipboard');
      setTimeout(() => shaEl.classList.remove('is-copied'), 1800);
    };
    shaEl.addEventListener('click', copySha);
    shaEl.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); copySha(); } });
  }

  const shaInput = document.getElementById('sha-verify-input');
  const shaResult = document.getElementById('sha-verify-result');
  const shaDropzone = document.getElementById('sha-dropzone');

  async function verifyFile(file) {
    if (!file || !shaResult) return;
    shaResult.className = 'sha-verifier__result';
    shaDropzone?.classList.remove('is-match', 'is-mismatch');
    shaResult.textContent = `Hashing ${file.name}…`;
    const isExe = /\.exe$/i.test(file.name);
    const expected = isExe
      ? String(APP_CONFIG.windows?.sha256 || '').toUpperCase()
      : (shaEl?.textContent || APP_CONFIG.sha256).trim().toUpperCase();
    const label = isExe ? 'Windows installer' : 'APK';
    try {
      const buf = await file.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', buf);
      const hex = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
      if (!expected) {
        shaResult.textContent = `SHA-256: ${hex}`;
        return;
      }
      if (hex === expected) {
        shaResult.classList.add('is-match');
        shaDropzone?.classList.add('is-match');
        shaResult.textContent = `Verified ✓ ${label} matches the recorded release (${hex.slice(0, 12)}…)`;
        showToast(`${label} checksum verified ✓`);
      } else {
        shaResult.classList.add('is-mismatch');
        shaDropzone?.classList.add('is-mismatch');
        shaResult.textContent = `No match for the recorded ${label} checksum. Got ${hex.slice(0, 16)}…`;
        showToast(`${label} checksum does not match`);
      }
    } catch {
      shaResult.textContent = 'Could not hash file in this browser.';
    }
  }

  shaInput?.addEventListener('change', () => verifyFile(shaInput.files?.[0]));
  if (shaDropzone) {
    ['dragenter', 'dragover'].forEach(ev => shaDropzone.addEventListener(ev, e => { e.preventDefault(); shaDropzone.classList.add('is-dragover'); }));
    ['dragleave', 'drop'].forEach(ev => shaDropzone.addEventListener(ev, e => { e.preventDefault(); shaDropzone.classList.remove('is-dragover'); }));
    shaDropzone.addEventListener('drop', e => {
      const file = e.dataTransfer?.files?.[0];
      if (file) verifyFile(file);
    });
  }

  /* ---------- Scroll, Pins, Reveals & Back-to-Top ---------- */
  const pins = [...document.querySelectorAll('[data-pin]')].map(sec => ({
    sec, steps: [...sec.querySelectorAll('[data-step]')]
  }));

  function updatePins() {
    for (const s of pins) {
      const r = s.sec.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) continue;
      const total = Math.max(1, r.height - innerHeight);
      const p = Math.min(1, Math.max(0, -r.top / total));
      s.sec.style.setProperty('--p', p.toFixed(4));
      const idx = Math.min(s.steps.length - 1, Math.floor(p * s.steps.length * 1.15));
      s.steps.forEach((st, j) => st.classList.toggle('active', j <= idx));
    }
  }

  const backTop = document.getElementById('back-top');
  if (!reduced) {
    let maxScroll = Math.max(1, html.scrollHeight - innerHeight);
    addEventListener('resize', () => { maxScroll = Math.max(1, html.scrollHeight - innerHeight); }, { passive: true });
    let smooth = scrollY;
    (function raf() {
      smooth += (scrollY - smooth) * 0.12;
      const ratio = Math.min(1, Math.max(0, smooth / maxScroll));
      html.style.setProperty('--scroll-p', ratio.toFixed(4));
      if (backTop) backTop.style.setProperty('--scroll-p', ratio.toFixed(4));
      updatePins();
      requestAnimationFrame(raf);
    })();
  } else {
    pins.forEach(s => s.steps.forEach(st => st.classList.add('active')));
  }

  backTop?.addEventListener('click', () => scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }));

  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      io.unobserve(e.target);
    });
  }, { threshold: 0.14, rootMargin: '0px 0px -6% 0px' });

  document.querySelectorAll('[data-reveal]').forEach(el => io.observe(el));

  document.querySelectorAll('[data-split]').forEach(el => {
    const text = el.textContent.trim();
    el.setAttribute('aria-label', text);
    el.textContent = '';
    text.split(/\s+/).forEach((word, i) => {
      const mask = document.createElement('span'); mask.className = 'w'; mask.setAttribute('aria-hidden', 'true');
      const inner = document.createElement('span'); inner.className = 'wi'; inner.textContent = word;
      inner.style.setProperty('--i', i);
      mask.appendChild(inner); el.appendChild(mask);
      el.appendChild(document.createTextNode(' '));
    });
    io.observe(el);
  });

  document.querySelectorAll('.section__title').forEach(h => {
    let idx = 0;
    [...h.childNodes].forEach(node => {
      if (node.nodeType === 3) {
        const frag = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach(part => {
          if (/^\s+$/.test(part) || !part) frag.appendChild(document.createTextNode(part));
          else {
            const w = document.createElement('span'); w.className = 'w';
            const wi = document.createElement('span'); wi.className = 'wi'; wi.textContent = part;
            wi.style.setProperty('--i', idx++);
            w.appendChild(wi); frag.appendChild(w);
          }
        });
        node.replaceWith(frag);
      } else if (node.nodeType === 1 && node.tagName === 'EM') {
        const em = document.createElement('em');
        node.textContent.split(/(\s+)/).forEach(part => {
          if (/^\s+$/.test(part) || !part) em.appendChild(document.createTextNode(part));
          else {
            const w = document.createElement('span'); w.className = 'w';
            const wi = document.createElement('span'); wi.className = 'wi'; wi.textContent = part;
            wi.style.setProperty('--i', idx++);
            w.appendChild(wi); em.appendChild(w);
          }
        });
        node.replaceWith(em);
      }
    });
  });

  /* ---------- Dynamic Nav, Menu, Theme & Cinema Dim Mode ---------- */
  const nav = document.getElementById('nav');
  let lastY = scrollY, scrollTimer;
  addEventListener('scroll', () => {
    const y = scrollY;
    nav.classList.toggle('is-scrolled', y > 40);
    nav.classList.toggle('is-hidden', y > lastY && y > 300);
    if (backTop) backTop.hidden = y < 480;
    lastY = y;
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => nav.classList.remove('is-hidden'), 220);
  }, { passive: true });

  const navLinks = [...document.querySelectorAll('.nav__links a[href^="#"]')];
  const nio = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      navLinks.forEach(a => {
        if (a.hash === '#' + e.target.id) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-40% 0px -50% 0px' });
  document.querySelectorAll('main section[id]').forEach(s => nio.observe(s));

  const menu = document.getElementById('menu');
  const burger = document.getElementById('burger');
  if (burger && menu) {
    if (!('commandForElement' in HTMLButtonElement.prototype)) {
      burger.addEventListener('click', () => menu.togglePopover?.());
    }
    menu.addEventListener('click', e => {
      if (e.target.tagName === 'A') menu.hidePopover?.();
    });
  }

  const toolsBtn = document.getElementById('tools-btn');
  const toolsMenu = document.getElementById('tools-menu');
  if (toolsBtn && toolsMenu) {
    const setTools = open => {
      toolsMenu.hidden = !open;
      toolsBtn.setAttribute('aria-expanded', String(open));
    };
    toolsBtn.addEventListener('click', e => {
      e.stopPropagation();
      setTools(toolsMenu.hidden);
    });
    toolsMenu.addEventListener('click', () => setTools(false));
    document.addEventListener('click', e => {
      if (!e.target.closest('.tools-wrap')) setTools(false);
    });
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && !toolsMenu.hidden) { setTools(false); toolsBtn.focus(); }
    });
  }

  const themeBtn = document.getElementById('theme-toggle');
  const savedTheme = localStorage.getItem('mb_theme');
  if (savedTheme) html.dataset.theme = savedTheme;
  themeBtn?.addEventListener('click', () => {
    const next = html.dataset.theme === 'light' ? 'dark' : 'light';
    const apply = () => { html.dataset.theme = next; localStorage.setItem('mb_theme', next); };
    if (document.startViewTransition && !reduced) document.startViewTransition(apply);
    else apply();
    showToast(`Theme: ${next}`);
  });

  const cinemaBtn = document.getElementById('cinema-toggle');
  cinemaBtn?.addEventListener('click', () => {
    const active = body.classList.toggle('cinema-mode');
    cinemaBtn.setAttribute('aria-pressed', String(active));
    showToast(active ? 'Cinema Dim Mode enabled' : 'Cinema Dim Mode disabled');
  });

  /* ---------- Requirements & Live Release Tracking ---------- */
  const reqGrid = document.getElementById('req-grid');
  if (reqGrid) {
    reqGrid.innerHTML = APP_CONFIG.requirements.map(r => `<div><dt>${r.label}</dt><dd>${r.value}</dd></div>`).join('');
  }

  /* ---------- Compact QR Code SVG Generator (Byte mode, ECC-L) ---------- */
  function renderQrSvg(text, container) {
    if (!container) return;
    const data = [...new TextEncoder().encode(text)];
    // Capacities for Versions 1..8 (ECC-L byte mode)
    const caps = [0, 17, 32, 53, 78, 106, 134, 154, 192];
    const ecCounts = [0, 7, 10, 15, 20, 26, 18, 20, 24];
    const dataBlocks = [0, 1, 1, 1, 1, 1, 2, 2, 2];
    let ver = caps.findIndex((c, i) => i > 0 && c >= data.length);
    if (ver < 1) return;
    const size = ver * 4 + 17;
    const m = Array.from({ length: size }, () => Array(size).fill(null));
    const reserved = Array.from({ length: size }, () => Array(size).fill(false));

    const setMod = (r, c, v, res = true) => {
      if (r >= 0 && r < size && c >= 0 && c < size) { m[r][c] = v ? 1 : 0; if (res) reserved[r][c] = true; }
    };
    const drawFinder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
        const inside = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const on = inside && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        setMod(r0 + r, c0 + c, on);
      }
    };
    drawFinder(0, 0); drawFinder(0, size - 7); drawFinder(size - 7, 0);
    for (let i = 8; i < size - 8; i++) { setMod(6, i, i % 2 === 0); setMod(i, 6, i % 2 === 0); }
    setMod(size - 8, 8, 1);

    const alignPos = { 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42] }[ver];
    if (alignPos) {
      for (const r of alignPos) for (const c of alignPos) {
        if (reserved[r][c]) continue;
        for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
          setMod(r + dr, c + dc, Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0));
        }
      }
    }
    for (let i = 0; i < 9; i++) {
      if (i !== 6) { reserved[8][i] = true; reserved[i][8] = true; }
      if (i < 8) { reserved[8][size - 1 - i] = true; reserved[size - 1 - i][8] = true; }
    }

    // Build bitstream
    const totalCw = { 1: 26, 2: 44, 3: 70, 4: 100, 5: 134, 6: 172, 7: 196, 8: 242 }[ver];
    const blocks = dataBlocks[ver], ecLen = ecCounts[ver], dataCw = totalCw - blocks * ecLen;
    const bits = [];
    const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
    pushBits(0b0100, 4);
    pushBits(data.length, 8);
    data.forEach(b => pushBits(b, 8));
    for (let i = 0; i < 4 && bits.length < dataCw * 8; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    const bytes = [];
    for (let i = 0; i < bits.length; i += 8) bytes.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
    const pads = [0xec, 0x11];
    for (let i = 0; bytes.length < dataCw; i++) bytes.push(pads[i % 2]);

    // GF(256) Reed-Solomon
    const exp = Array(512).fill(0), log = Array(256).fill(0);
    for (let i = 0, x = 1; i < 255; i++) { exp[i] = x; log[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
    for (let i = 255; i < 512; i++) exp[i] = exp[i - 255];
    const gfMul = (a, b) => (a && b ? exp[log[a] + log[b]] : 0);
    let gen = [1];
    for (let i = 0; i < ecLen; i++) {
      const next = Array(gen.length + 1).fill(0);
      for (let j = 0; j < gen.length; j++) { next[j] ^= gen[j]; next[j + 1] ^= gfMul(gen[j], exp[i]); }
      gen = next;
    }
    const rsEncode = msg => {
      const res = msg.concat(Array(ecLen).fill(0));
      for (let i = 0; i < msg.length; i++) {
        const c = res[i];
        if (c) for (let j = 0; j < gen.length; j++) res[i + j] ^= gfMul(gen[j], c);
      }
      return res.slice(msg.length);
    };

    const blkSize = Math.floor(dataCw / blocks), extra = dataCw % blocks;
    const dBlks = [], eBlks = [];
    for (let i = 0, off = 0; i < blocks; i++) {
      const len = blkSize + (i >= blocks - extra ? 1 : 0);
      const b = bytes.slice(off, off + len);
      off += len;
      dBlks.push(b); eBlks.push(rsEncode(b));
    }
    const finalCw = [];
    for (let i = 0; i < blkSize + (extra ? 1 : 0); i++) dBlks.forEach(b => { if (i < b.length) finalCw.push(b[i]); });
    for (let i = 0; i < ecLen; i++) eBlks.forEach(b => finalCw.push(b[i]));
    const finalBits = [];
    finalCw.forEach(b => { for (let i = 7; i >= 0; i--) finalBits.push((b >> i) & 1); });

    let bi = 0, up = true;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let i = 0; i < size; i++) {
        const r = up ? size - 1 - i : i;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (!reserved[r][c]) {
            const bit = bi < finalBits.length ? finalBits[bi++] : 0;
            m[r][c] = bit ^ ((r + c) % 2 === 0 ? 1 : 0);
          }
        }
      }
      up = !up;
    }

    // Format info for ECC-L (01) + Mask 0 (000) -> 01000 -> BCH 0x77c4 (masked 0x5412 => 111011111000100)
    const fmtBits = [1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0];
    for (let i = 0; i < 15; i++) {
      const v = fmtBits[i];
      if (i < 6) m[8][i] = v;
      else if (i < 8) m[8][i + 1] = v;
      else m[8][size - 15 + i] = v;
      if (i < 8) m[size - 1 - i][8] = v;
      else if (i < 9) m[15 - i][8] = v;
      else m[14 - i][8] = v;
    }

    let rects = '';
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (m[r][c]) rects += `<rect x="${c}" y="${r}" width="1" height="1"/>`;
    container.innerHTML = `<svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
  }

  const qrEl = document.getElementById('dl-qr');
  renderQrSvg(APP_CONFIG.directApkUrl, qrEl);

  function applyLiveRelease(rel) {
    if (!rel?.tag_name) return null;
    const ver = rel.tag_name.replace(/^v/, '');
    const setAll = (key, text) => document.querySelectorAll(`[data-live="${key}"]`).forEach(el => { el.textContent = text; });
    setAll('release', ver);
    const fmt = n => Number(n).toLocaleString('en-US');
    if (Number.isFinite(Number(rel.downloads))) setAll('downloads', fmt(rel.downloads));
    if (Number.isFinite(Number(rel.stars))) setAll('stars', fmt(rel.stars));
    if (Number.isFinite(Number(rel.forks))) setAll('forks', fmt(rel.forks));
    const apk = rel.assets?.find(a => a.name?.endsWith('.apk'));
    if (apk?.size) setAll('apk-size', (apk.size / (1024 * 1024)).toFixed(2));
    if (rel.html_url) document.querySelectorAll('[data-live-href="release"]').forEach(link => { link.href = rel.html_url; });
    if (rel.repoUrl) document.querySelectorAll('[data-live-href="repo"]').forEach(link => { link.href = rel.repoUrl; });
    return { ver, apk };
  }

  fetch('/api/release', { headers: { Accept: 'application/json' } })
    .then(r => r.ok ? r.json() : null)
    .then(rel => {
      const live = applyLiveRelease(rel);
      if (!live) return;
      const { ver, apk } = live;
      const dlVer = document.getElementById('dl-version');
      if (dlVer) dlVer.textContent = ver;
      const dlTitle = document.getElementById('dl-title');
      if (dlTitle) dlTitle.textContent = `Moviebox ${ver} for Android`;
      if (rel.published_at) {
        const dlDate = document.getElementById('dl-date');
        if (dlDate) dlDate.textContent = rel.published_at.slice(0, 10);
      }
      const btn = document.getElementById('dl-btn');
      const btnLabel = document.getElementById('dl-btn-label');
      const relBtn = document.getElementById('dl-releases-btn');
      if (relBtn && rel.html_url) relBtn.href = rel.html_url;
      if (apk) {
        const sizeMb = (apk.size / (1024 * 1024)).toFixed(2);
        const dlSize = document.getElementById('dl-size');
        if (dlSize) dlSize.textContent = `${sizeMb} MB`;
        if (btn && apk.browser_download_url) {
          btn.href = apk.browser_download_url;
          renderQrSvg(apk.browser_download_url, qrEl);
        }
        if (btnLabel) btnLabel.textContent = `Download APK (v${ver} · ${sizeMb} MB)`;
      } else if (btn && rel.html_url) {
        btn.href = rel.html_url;
      }
      const badge = document.getElementById('dl-badge');
      let prevSeen = null;
      try { prevSeen = localStorage.getItem('mb_last_ver'); } catch {}
      if (badge) {
        badge.hidden = false;
        badge.textContent = prevSeen && prevSeen !== ver ? `Update available: v${ver}` : `Latest verified release: v${ver}`;
      }
      try { localStorage.setItem('mb_last_ver', ver); } catch {}
    }).catch(() => {});

  /* ---------- TMDB Fetch + Request Counter ---------- */
  const tmdbCache = new Map();
  let tmdbReqCount = 0;
  const reqCountEl = document.getElementById('tmdb-req-count');

  function tmdbFetch(path, params = {}) {
    const qs = new URLSearchParams({ path, language: 'en-US', ...params });
    const url = `${TMDB_PROXY}?${qs.toString()}`;
    if (tmdbCache.has(url)) return tmdbCache.get(url);
    tmdbReqCount++;
    if (reqCountEl) reqCountEl.textContent = String(tmdbReqCount);
    const p = fetch(url).then(r => { if (!r.ok) throw new Error('TMDB ' + r.status); return r.json(); });
    tmdbCache.set(url, p);
    return p;
  }

  /* ---------- Persistent Watchlist & Recently Viewed ---------- */
  const watchlistDrawer = document.getElementById('watchlist-drawer');
  const watchlistItemsEl = document.getElementById('watchlist-items');
  const watchlistCountEl = document.getElementById('watchlist-count');
  const watchlistOpenBtn = document.getElementById('watchlist-open');

  function getStored(key) {
    try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; }
  }
  const PREF_KEYS = new Set(['mb_watchlist', 'mb_recent', 'mb_recent_searches']);
  function preferencesAllowed() {
    return !window.MovieboxCompliance || window.MovieboxCompliance.canStorePreferences();
  }
  function setStored(key, val) {
    // Removing data is always allowed; saving new preference data needs consent.
    const clearing = Array.isArray(val) && val.length === 0;
    if (PREF_KEYS.has(key) && !preferencesAllowed() && !clearing) return false;
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch { return false; }
  }

  function renderWatchlist() {
    const list = getStored('mb_watchlist');
    if (watchlistCountEl) watchlistCountEl.textContent = String(list.length);
    if (!watchlistItemsEl) return;
    if (!list.length) {
      watchlistItemsEl.innerHTML = '<p style="color:var(--dim);font-size:14px">Your watchlist is empty. Open any title to save it here.</p>';
      return;
    }
    watchlistItemsEl.innerHTML = list.map(item =>
      `<div class="drawer__item">` +
        `<img src="${item.poster ? TMDB_IMG + '/w185' + item.poster : FALLBACK_POSTER}" alt="" />` +
        `<div><h4>${item.title}</h4><p>${item.year || 'TBA'} · ${item.type.toUpperCase()}</p></div>` +
        `<button class="icon-btn" type="button" data-wl-remove="${item.type}:${item.id}" aria-label="Remove">✕</button>` +
      `</div>`
    ).join('');
    watchlistItemsEl.querySelectorAll('[data-wl-remove]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [t, id] = btn.dataset.wlRemove.split(':');
        toggleWatchlist({ type: t, id: Number(id) });
      });
    });
  }

  function isInWatchlist(type, id) {
    return getStored('mb_watchlist').some(x => x.type === type && Number(x.id) === Number(id));
  }

  function toggleWatchlist(item) {
    const list = getStored('mb_watchlist');
    const idx = list.findIndex(x => x.type === item.type && Number(x.id) === Number(item.id));
    if (idx >= 0) {
      list.splice(idx, 1);
      showToast('Removed from watchlist');
    } else {
      if (!preferencesAllowed()) {
        showToast('Preferences are off. Allow them in Cookie Preferences to save titles.');
        window.MovieboxCompliance?.openLegalModal?.('cookies');
        return false;
      }
      list.unshift(item);
      showToast(`Saved “${item.title}” to watchlist`);
    }
    setStored('mb_watchlist', list.slice(0, 30));
    renderWatchlist();
    return idx < 0;
  }

  if (watchlistOpenBtn && watchlistDrawer) {
    watchlistOpenBtn.addEventListener('click', () => watchlistDrawer.togglePopover?.());
  }
  document.getElementById('watchlist-close')?.addEventListener('click', () => watchlistDrawer?.hidePopover?.());
  document.getElementById('watchlist-clear')?.addEventListener('click', () => {
    setStored('mb_watchlist', []);
    renderWatchlist();
    showToast('Watchlist cleared');
  });
  document.getElementById('watchlist-share')?.addEventListener('click', () => {
    const list = getStored('mb_watchlist');
    if (!list.length) { showToast('Add titles first to share'); return; }
    const url = `${location.origin}${location.pathname}?list=${list.map(x => `${x.type}:${x.id}`).join(',')}`;
    navigator.clipboard?.writeText(url);
    showToast('Shareable watchlist URL copied');
  });
  renderWatchlist();

  function addRecent(item) {
    if (!preferencesAllowed()) return;
    const rec = getStored('mb_recent').filter(x => !(x.type === item.type && Number(x.id) === Number(item.id)));
    rec.unshift(item);
    setStored('mb_recent', rec.slice(0, 8));
    renderRecent();
  }

  function renderRecent() {
    const sec = document.getElementById('recent-sec');
    const strip = document.getElementById('recent-strip');
    const rec = getStored('mb_recent');
    if (!sec || !strip) return;
    sec.hidden = !rec.length;
    if (rec.length) renderPosters(strip, rec);
  }

  /* ---------- Modal, Trailers & TV Seasons ---------- */
  const modal = document.getElementById('modal');
  const modalContent = document.getElementById('modal-content');

  function openModal(htmlStr) {
    modalContent.innerHTML = htmlStr;
    if (!modal.open) modal.showModal();
  }

  function closeModal() {
    if (modal.open) modal.close();
  }

  modal.addEventListener('click', e => {
    if (e.target === modal || e.target.closest('[data-close-modal]')) modal.close();
  });

  document.querySelectorAll('[data-screen]').forEach(card => {
    card.addEventListener('click', () => {
      const s = SCREEN_DATA[card.dataset.screen];
      if (!s) return;
      openModal(
        `<h2 id="modal-title" class="modal__title serif">${s.title}</h2>` +
        `<p class="modal__meta">${s.subtitle}</p>` +
        `<p class="modal__overview">${s.desc}</p>` +
        `<a class="btn btn--primary btn--small" href="#download" data-close-modal>Download APK</a>`
      );
    });
  });

  function openMediaModal(type, id, cardWrap) {
    document.querySelectorAll('[data-vt="active"]').forEach(el => el.removeAttribute('data-vt'));
    if (cardWrap) cardWrap.dataset.vt = 'active';

    const show = () => {
      openModal('<p style="color:var(--dim)">Loading details from TMDB…</p>');
      tmdbFetch(`/${type}/${id}`, { append_to_response: 'credits,videos' }).then(d => {
        const title = d.title || d.name || 'Untitled';
        const year = (d.release_date || d.first_air_date || '').slice(0, 4);
        const runtime = d.runtime ? `${d.runtime} min` : (d.number_of_seasons ? `${d.number_of_seasons} seasons` : '');
        const score = d.vote_average ? Number(d.vote_average) : 0;
        const meta = [year, runtime, score ? `★ ${score.toFixed(1)}` : ''].filter(Boolean).join(' · ');
        const poster = d.poster_path ? `${TMDB_IMG}/w500${d.poster_path}` : FALLBACK_POSTER;
        const cast = (d.credits?.cast?.slice(0, 8) || []).map(c => `<span>${c.name}</span>`).join('');
        const shareUrl = `${location.origin}${location.pathname}?list=${type}:${id}`;
        const trailer = d.videos?.results?.find(v => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'));
        const saved = isInWatchlist(type, id);

        addRecent({ id: Number(id), media_type: type, title, release_date: d.release_date || d.first_air_date || '', poster_path: d.poster_path, vote_average: score });

        const seasonsHtml = type === 'tv' && d.seasons?.length
          ? `<div class="modal__seasons" id="modal-seasons">${d.seasons.filter(s => s.season_number > 0).slice(0, 6).map((s, i) =>
              `<button type="button" class="${i === 0 ? 'is-active' : ''}" data-season="${s.season_number}">S${s.season_number} (${s.episode_count} ep)</button>`
            ).join('')}</div>`
          : '';

        const primaryCta = `<button class="btn btn--primary btn--small" type="button" id="modal-watch-btn">▶ Watch Now</button>`;

        modalContent.innerHTML =
          `<div class="modal__movie">` +
            `<img class="modal__poster" src="${poster}" alt="" />` +
            `<div>` +
              `<h2 id="modal-title" class="modal__title serif">${title}</h2>` +
              `<p class="modal__meta">${meta}</p>` +
              `<div class="modal__meter"><span>Audience Score</span><meter min="0" max="10" low="4" high="7.5" optimum="9" value="${score.toFixed(1)}"></meter><span>${score.toFixed(1)}/10</span></div>` +
              `<p class="modal__overview">${d.overview || 'No overview available.'}</p>` +
              (cast ? `<div class="modal__cast">${cast}</div>` : '') +
              `<div class="modal__actions">` +
                primaryCta +
                `<button class="btn btn--ghost btn--small" type="button" id="wl-toggle-btn">${saved ? '✓ Saved' : '♡ Save'}</button>` +
                (trailer ? `<button class="btn btn--ghost btn--small" type="button" id="watch-trailer-btn" data-yt="${trailer.key}">▶ Watch Trailer</button>` : '') +
                `<button class="btn btn--ghost btn--small" type="button" id="copy-share" data-share="${shareUrl}">Copy Share Link</button>` +
              `</div>` +
              seasonsHtml +
              `<div id="trailer-slot"></div>` +
            `</div>` +
          `</div>`;

        let activeSeason = 1;
        document.getElementById('modal-watch-btn')?.addEventListener('click', () => {
          const watchParam = type === 'tv' ? `tv:${id}:${activeSeason}:1` : `movie:${id}`;
          location.href = `watch.html?watch=${watchParam}`;
        });

        document.getElementById('wl-toggle-btn')?.addEventListener('click', e => {
          const added = toggleWatchlist({ id: Number(id), type, title, year, poster: d.poster_path });
          e.currentTarget.textContent = added ? '✓ Saved' : '♡ Save';
        });

        document.getElementById('watch-trailer-btn')?.addEventListener('click', e => {
          const key = e.currentTarget.dataset.yt;
          const slot = document.getElementById('trailer-slot');
          if (slot && key) {
            slot.innerHTML = `<iframe class="modal__trailer" src="https://www.youtube-nocookie.com/embed/${key}?autoplay=1" allow="autoplay; encrypted-media" allowfullscreen title="${title} trailer"></iframe>`;
            e.currentTarget.remove();
          }
        });

        document.getElementById('copy-share')?.addEventListener('click', e => {
          navigator.clipboard?.writeText(e.currentTarget.dataset.share);
          e.currentTarget.textContent = 'Copied ✓';
          showToast('Share link copied');
        });

        document.getElementById('modal-seasons')?.addEventListener('click', e => {
          const btn = e.target.closest('[data-season]');
          if (!btn) return;
          activeSeason = Number(btn.dataset.season) || 1;
          document.querySelectorAll('#modal-seasons button').forEach(b => b.classList.remove('is-active'));
          btn.classList.add('is-active');
        });
      }).catch(() => {
        modalContent.innerHTML = '<p style="color:var(--dim)">Could not load details from TMDB.</p>';
      });
    };

    if (document.startViewTransition && !reduced) document.startViewTransition(show);
    else show();
  }

  /* ---------- Programme Tabs, Genres, Sort & Load More ---------- */
  const tabsEl = document.querySelector('.tabs');
  const programmeGrid = document.getElementById('programme-grid');
  const genreChips = document.getElementById('genre-chips');
  const sortSelect = document.getElementById('programme-sort');
  const moreBtn = document.getElementById('programme-more');

  const progState = { feed: 'trending', genre: '', sort: 'popularity.desc', page: 1 };
  const feedMap = { trending: '/trending/movie/day', tv: '/tv/popular', top: '/movie/top_rated', upcoming: '/movie/upcoming' };

  function renderSkeletons(container, count) {
    container.innerHTML = Array.from({ length: count }, () =>
      '<div class="skeleton-card"><div class="skeleton-box"></div><div class="skeleton-line"></div></div>'
    ).join('');
  }

  function renderPosters(container, items, append = false) {
    if (!append) container.innerHTML = '';
    if (!items.length && !append) { container.innerHTML = '<p style="color:var(--dim)">No matching titles found.</p>'; return; }
    items.slice(0, 12).forEach(item => {
      const type = item.media_type || (item.first_air_date ? 'tv' : 'movie');
      const title = item.title || item.name || 'Untitled';
      const date = (item.release_date || item.first_air_date || '').slice(0, 4);
      const rating = item.vote_average ? Number(item.vote_average).toFixed(1) : 'N/A';
      const p = item.poster_path;
      const src = p ? `${TMDB_IMG}/w342${p}` : FALLBACK_POSTER;
      const srcset = p ? `${TMDB_IMG}/w185${p} 185w, ${TMDB_IMG}/w342${p} 342w, ${TMDB_IMG}/w500${p} 500w` : '';

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'poster-card';
      card.innerHTML =
        `<div class="poster-card__imgwrap">` +
          `<span class="poster-card__rating">★ ${rating}</span>` +
          `<img class="poster-card__img" src="${src}" ${srcset ? `srcset="${srcset}" sizes="(max-width:600px) 45vw, 180px"` : ''} alt="${title.replace(/"/g, '&quot;')}" loading="lazy" decoding="async" width="500" height="750" />` +
        `</div>` +
        `<span class="poster-card__title">${title}</span>` +
        `<span class="poster-card__meta">${date || 'TBA'} · ${type.toUpperCase()}</span>`;

      const wrap = card.querySelector('.poster-card__imgwrap');
      const img = card.querySelector('.poster-card__img');
      if (img.complete) wrap.classList.add('is-loaded');
      img.addEventListener('load', () => wrap.classList.add('is-loaded'));
      img.addEventListener('error', () => { img.removeAttribute('srcset'); img.src = FALLBACK_POSTER; wrap.classList.add('is-loaded'); });

      card.addEventListener('pointerenter', () => tmdbFetch(`/${type}/${item.id}`, { append_to_response: 'credits,videos' }), { once: true });
      attachTilt(card, '.poster-card__imgwrap');
      card.addEventListener('click', () => openMediaModal(type, item.id, wrap));
      container.appendChild(card);
    });
  }

  let spotlightPopulated = false;
  function updateSpotlight(item) {
    if (!item || spotlightPopulated) return;
    spotlightPopulated = true;
    const title = item.title || item.name || 'Trending Now';
    const year = (item.release_date || item.first_air_date || '').slice(0, 4);
    const score = item.vote_average ? Number(item.vote_average).toFixed(1) : '8.0';
    spotlightItem = { id: item.id, type: item.media_type || 'movie', title, year, poster: item.poster_path };

    const posterEl = document.getElementById('spotlight-poster');
    const ratingEl = document.getElementById('spotlight-rating');
    const titleEl = document.getElementById('spotlight-title');
    const overviewEl = document.getElementById('spotlight-overview');
    const metaEl = document.getElementById('spotlight-meta');
    const saveBtn = document.getElementById('spotlight-save');

    if (posterEl && item.poster_path) { posterEl.src = `${TMDB_IMG}/w500${item.poster_path}`; posterEl.alt = `${title} poster`; }
    if (ratingEl) ratingEl.textContent = `★ ${score}`;
    if (titleEl) titleEl.innerHTML = `Trending #1: <em>${title}</em>`;
    if (overviewEl && item.overview) overviewEl.textContent = item.overview;
    if (metaEl) metaEl.textContent = [year, `★ ${score} TMDB`, 'Ready to stream in Android App'].filter(Boolean).join(' · ');
    if (saveBtn) saveBtn.textContent = isInWatchlist(spotlightItem.type, spotlightItem.id) ? '✓ Saved to Watchlist' : '♡ Save to Watchlist';
  }

  function loadProgramme(append = false) {
    if (!programmeGrid) return;
    if (!append) { progState.page = 1; renderSkeletons(programmeGrid, 6); }
    const path = progState.genre ? '/discover/movie' : (feedMap[progState.feed] || feedMap.trending);
    const params = { page: String(progState.page) };
    if (progState.genre) {
      params.with_genres = progState.genre;
      params.sort_by = progState.sort;
      if (progState.sort === 'vote_average.desc') params['vote_count.gte'] = '300';
    }
    tmdbFetch(path, params)
      .then(data => {
        const results = data.results || [];
        if (progState.feed === 'trending' && !progState.genre && results[0]) updateSpotlight(results[0]);
        renderPosters(programmeGrid, results, append);
      })
      .catch(() => { if (!append) programmeGrid.innerHTML = '<p style="color:var(--dim)">Unable to reach TMDB right now.</p>'; });
  }

  if (tabsEl) {
    const ink = Object.assign(document.createElement('span'), { className: 'tabs__ink' });
    tabsEl.appendChild(ink);
    const moveInk = el => {
      if (!el) return;
      const r = el.getBoundingClientRect(), p = tabsEl.getBoundingClientRect();
      ink.style.left = (r.left - p.left) + 'px';
      ink.style.width = r.width + 'px';
    };
    requestAnimationFrame(() => moveInk(tabsEl.querySelector('.tab.is-active')));
    addEventListener('resize', () => moveInk(tabsEl.querySelector('.tab.is-active')));

    tabsEl.addEventListener('click', e => {
      const t = e.target.closest('.tab[data-feed]');
      if (!t) return;
      tabsEl.querySelectorAll('.tab').forEach(x => { x.classList.remove('is-active'); x.setAttribute('aria-selected', 'false'); });
      t.classList.add('is-active'); t.setAttribute('aria-selected', 'true');
      moveInk(t);
      progState.feed = t.dataset.feed;
      progState.genre = '';
      genreChips?.querySelectorAll('.chip-btn').forEach((c, idx) => c.classList.toggle('is-active', idx === 0));
      loadProgramme(false);
    });
  }

  genreChips?.addEventListener('click', e => {
    const btn = e.target.closest('.chip-btn');
    if (!btn) return;
    genreChips.querySelectorAll('.chip-btn').forEach(b => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    progState.genre = btn.dataset.genre;
    loadProgramme(false);
  });

  sortSelect?.addEventListener('change', () => {
    progState.sort = sortSelect.value;
    if (!progState.genre) {
      progState.genre = '28,18,878,53,35,16';
    }
    loadProgramme(false);
  });

  moreBtn?.addEventListener('click', () => {
    progState.page++;
    loadProgramme(true);
  });

  loadProgramme(false);
  renderRecent();

  /* ---------- Search + Instant Suggestions + ?q= Sync ---------- */
  const searchForm = document.getElementById('search-form');
  const searchInput = document.getElementById('search-input');
  const searchGrid = document.getElementById('search-grid');
  const searchStatus = document.getElementById('search-status');
  const suggestBox = document.getElementById('search-suggest');
  let searchTimer, suggestTimer;

  function runSearch(q) {
    if (!searchGrid) return;
    if (!q || q.trim().length < 2) {
      if (searchStatus) searchStatus.textContent = 'Showing popular picks · type any title above to search TMDB live.';
      tmdbFetch('/movie/popular').then(d => renderPosters(searchGrid, (d.results || []).slice(0, 6))).catch(() => {});
      return;
    }
    if (searchStatus) searchStatus.textContent = `Searching TMDB for “${q.trim()}”…`;
    renderSkeletons(searchGrid, 6);
    tmdbFetch('/search/multi', { query: q.trim() }).then(d => {
      const list = (d.results || []).filter(x => x.media_type !== 'person');
      if (searchStatus) searchStatus.textContent = `${list.length} result(s) for “${q.trim()}”. Click any poster for details.`;
      renderPosters(searchGrid, list);
    }).catch(() => {
      if (searchStatus) searchStatus.textContent = 'Search failed · please check your connection.';
    });
  }

  if (searchForm && searchInput && suggestBox) {
    searchForm.addEventListener('submit', e => { e.preventDefault(); suggestBox.hidden = true; runSearch(searchInput.value); });
    searchInput.addEventListener('input', () => {
      const val = searchInput.value.trim();
      clearTimeout(searchTimer);
      clearTimeout(suggestTimer);
      searchTimer = setTimeout(() => runSearch(val), 360);
      if (val.length < 2) { suggestBox.hidden = true; return; }
      suggestTimer = setTimeout(() => {
        tmdbFetch('/search/multi', { query: val }).then(d => {
          const hits = (d.results || []).filter(x => x.media_type !== 'person').slice(0, 5);
          if (!hits.length) { suggestBox.hidden = true; return; }
          suggestBox.innerHTML = hits.map(h => {
            const t = h.media_type || 'movie';
            const name = h.title || h.name || 'Untitled';
            const yr = (h.release_date || h.first_air_date || '').slice(0, 4);
            return `<button type="button" role="option" data-type="${t}" data-id="${h.id}"><span>${name}</span><span style="color:var(--dim)">${yr || 'TBA'} · ${t.toUpperCase()}</span></button>`;
          }).join('');
          suggestBox.hidden = false;
        }).catch(() => { suggestBox.hidden = true; });
      }, 150);
    });
    suggestBox.addEventListener('click', e => {
      const btn = e.target.closest('button[data-id]');
      if (!btn) return;
      suggestBox.hidden = true;
      openMediaModal(btn.dataset.type, btn.dataset.id);
    });
    document.addEventListener('click', e => { if (!e.target.closest('.search-wrap')) suggestBox.hidden = true; });

    const qParam = new URLSearchParams(location.search).get('q');
    if (qParam) { searchInput.value = qParam; runSearch(qParam); }
    else runSearch('');
  }

  /* ---------- Shareable Watch-List (?list=...) ---------- */
  const listParam = new URLSearchParams(location.search).get('list');
  const sharedSec = document.getElementById('shared-list');
  const sharedGrid = document.getElementById('shared-grid');
  if (listParam && sharedSec && sharedGrid) {
    const entries = listParam.split(',').slice(0, 12).map(part => {
      const [t, id] = part.includes(':') ? part.split(':') : ['movie', part];
      return { type: t === 'tv' ? 'tv' : 'movie', id: parseInt(id, 10) };
    }).filter(x => x.id > 0);
    if (entries.length) {
      sharedSec.hidden = false;
      Promise.all(entries.map(e => tmdbFetch(`/${e.type}/${e.id}`).then(d => ({ ...d, media_type: e.type })).catch(() => null)))
        .then(res => renderPosters(sharedGrid, res.filter(Boolean)));
    }
  }

  /* ---------- Command Palette & Global Keyboard Shortcuts ---------- */
  const palette = document.getElementById('palette');
  const paletteInput = document.getElementById('palette-input');
  const paletteList = document.getElementById('palette-list');
  const cmdOpen = document.getElementById('cmd-open');
  const commands = [
    { label: 'App Showcase (5 Compose Screens)', action: () => location.hash = '#showcase' },
    { label: 'The Programme (Live TMDB)', action: () => location.hash = '#programme' },
    { label: 'Search TMDB Demo', action: () => { location.hash = '#search-demo'; setTimeout(() => searchInput?.focus(), 200); } },
    { label: 'Under the Hood & Developer', action: () => location.hash = '#under-the-hood' },
    { label: 'Open Saved Watchlist Drawer (W)', action: () => watchlistDrawer?.togglePopover?.() },
    { label: 'Download APK & SHA-256 Verifier', action: () => location.hash = '#download' },
    { label: 'Installation Guide & Requirements', action: () => location.hash = '#install' },
    { label: 'Privacy & Live Telemetry Audit', action: () => location.hash = '#privacy' },
    { label: 'Toggle Matinee Light / Cinema Dark Theme (T)', action: () => themeBtn?.click() },
    { label: 'Toggle Cinema Dim Mode (C)', action: () => cinemaBtn?.click() }
  ];

  function renderCommands(q = '') {
    if (!paletteList) return;
    const filtered = commands.filter(c => c.label.toLowerCase().includes(q.toLowerCase()));
    paletteList.innerHTML = filtered.map((c, i) => `<li><button type="button" data-cmd="${i}">${c.label}</button></li>`).join('');
    paletteList.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        palette.close();
        filtered[parseInt(btn.dataset.cmd, 10)]?.action();
      });
    });
  }

  function openPalette() {
    if (!palette) return;
    renderCommands('');
    paletteInput.value = '';
    palette.showModal();
    paletteInput.focus();
  }
  cmdOpen?.addEventListener('click', openPalette);
  palette?.addEventListener('click', e => { if (e.target === palette || e.target.closest('[data-close-palette]')) palette.close(); });
  paletteInput?.addEventListener('input', () => renderCommands(paletteInput.value));

  addEventListener('keydown', e => {
    const tag = e.target.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palette?.open ? palette.close() : openPalette(); return; }
    if (typing) return;
    if (e.key === '/' || e.key === '?') {
      e.preventDefault();
      if (e.key === '/') { location.hash = '#search-demo'; setTimeout(() => searchInput?.focus(), 180); }
      else openPalette();
    } else if (e.key.toLowerCase() === 'w') {
      watchlistDrawer?.togglePopover?.();
    } else if (e.key.toLowerCase() === 't') {
      themeBtn?.click();
    } else if (e.key.toLowerCase() === 'c') {
      cinemaBtn?.click();
    }
  });

  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const id = a.getAttribute('href');
      if (!id || id === '#') return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      scrollTo({ top: target.getBoundingClientRect().top + scrollY - 84, behavior: reduced ? 'auto' : 'smooth' });
      history.replaceState(null, '', id);
    });
  });

  document.querySelectorAll('a[href*="watch.html"]').forEach(a => {
    a.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (CSS.supports('view-transition-name: none')) return;
      e.preventDefault();
      document.body.classList.add('is-leaving');
      setTimeout(() => { location.href = a.href; }, 210);
    });
  });

  window.MovieboxApp = {
    TMDB_IMG, FALLBACK_POSTER, tmdbFetch, showToast, openModal, closeModal,
    openMediaModal, toggleWatchlist, isInWatchlist, renderWatchlist, renderRecent, getStored, setStored
  };
  window.MovieboxCompliance?.init?.();
})();

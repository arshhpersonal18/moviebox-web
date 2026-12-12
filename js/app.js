(() => {
  'use strict';

  const TMDB_KEY = 'fdd170c9d7c8db200710d267d83d1100';
  const TMDB_BASE = 'https://api.themoviedb.org/3';
  const TMDB_IMG = 'https://image.tmdb.org/t/p';
  const FALLBACK_POSTER = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 300'%3E%3Crect width='200' height='300' fill='%23101216'/%3E%3Crect x='65' y='115' width='70' height='70' rx='12' fill='none' stroke='%2300D2FF' stroke-width='4'/%3E%3Cpath d='M92 135v30l24-15z' fill='%2300D2FF'/%3E%3C/svg%3E";

  const APP_CONFIG = {
    version: '2.0.1',
    releaseDate: '2026-12-11',
    apkSize: '11.45 MB (Release) · 17.09 MB (Debug)',
    sha256: 'D48D552E0A37BEF35203DF0F139F6DAFB56AD5713B4723990138B83EAB374164',
    requirements: [
      { label: 'Minimum Android', value: 'Android 8.0 Oreo (API 26)+' },
      { label: 'Architecture', value: 'arm64-v8a · armeabi-v7a · x86_64' },
      { label: 'APK Size', value: '11.45 MB (Release APK)' },
      { label: 'Permissions', value: 'android.permission.INTERNET only' },
      { label: 'Connectivity', value: 'Active Wi-Fi or mobile data' },
      { label: 'Free Storage', value: '~35 MB (app + image cache)' }
    ],
    servers: [
      { id: 'vidlink', name: 'VidLink HD', movie: id => `https://vidlink.pro/movie/${id}`, tv: (id, s, e) => `https://vidlink.pro/tv/${id}/${s}/${e}` },
      { id: 'vidsrc_to', name: 'VidSrc.to', movie: id => `https://vidsrc.to/embed/movie/${id}`, tv: (id, s, e) => `https://vidsrc.to/embed/tv/${id}/${s}/${e}` },
      { id: 'vidrift', name: 'VidRift', movie: id => `https://embed.vidrift.net/embed/movie/${id}`, tv: (id, s, e) => `https://embed.vidrift.net/embed/tv/${id}/${s}/${e}` },
      { id: 'embedwave', name: 'EmbedWave', movie: id => `https://embedwave.cc/embed/movie/${id}`, tv: (id, s, e) => `https://embedwave.cc/embed/tv/${id}/${s}/${e}` },
      { id: 'vidsrc_pm', name: 'VidPrime', movie: id => `https://vidsrc.pm/embed/movie/${id}`, tv: (id, s, e) => `https://vidsrc.pm/embed/tv/${id}/${s}/${e}` },
      { id: 'vidsrc_xyz', name: 'VidSrc.xyz', movie: id => `https://vidsrc.xyz/embed/movie/${id}`, tv: (id, s, e) => `https://vidsrc.xyz/embed/tv/${id}/${s}/${e}` },
      { id: 'vidapi', name: 'VidAPI', movie: id => `https://vidapi.xyz/embed/movie/${id}`, tv: (id, s, e) => `https://vidapi.xyz/embed/tv/${id}/${s}/${e}` },
      { id: 'autoembed', name: 'AutoEmbed', movie: id => `https://player.autoembed.cc/embed/movie/${id}`, tv: (id, s, e) => `https://player.autoembed.cc/embed/tv/${id}/${s}/${e}` },
      { id: 'multiembed', name: 'MultiEmbed', movie: id => `https://multiembed.mov/?video_id=${id}&tmdb=1`, tv: (id, s, e) => `https://multiembed.mov/?video_id=${id}&tmdb=1&s=${s}&e=${e}` },
      { id: 'twoembed', name: '2Embed', movie: id => `https://www.2embed.cc/embed/${id}`, tv: (id, s, e) => `https://www.2embed.cc/embedtv/${id}&s=${s}&e=${e}` },
      { id: 'moviesapi', name: 'MoviesAPI', movie: id => `https://moviesapi.club/movie/${id}`, tv: (id, s, e) => `https://moviesapi.club/tv/${id}-${s}-${e}` },
      { id: 'nontongo', name: 'Nontongo', movie: id => `https://www.nontongo.win/embed/movie/${id}`, tv: (id, s, e) => `https://www.nontongo.win/embed/tv/${id}/${s}/${e}` }
    ]
  };

  const SCREEN_DATA = {
    home: { title: 'Home Screen', subtitle: 'MovieboxLogo + Trending, Popular & Genre Discovery', desc: 'Displays the Moviebox vector mark, Trending Today, Popular Movies, Top-Rated Series, Popular Series, and horizontal Movie/TV genre chips that open paginated genre grids.' },
    detail: { title: 'Movie & Series Details', subtitle: 'Backdrop, Runtime, Seasons, Cast & Similar Titles', desc: 'Shows full-bleed backdrop art, TMDB rating, year, runtime, Play Now and Save actions, full cast horizontal strip, TV season/episode picker, and similar title recommendations.' },
    search: { title: 'Search Interface', subtitle: 'Debounced Multi-Search & Local Query History', desc: 'Searches TMDB films and TV series as you type with instant poster grid results powered by BoxWithConstraints for both phones and tablets, plus recent local search chips.' },
    player: { title: 'Player Interface', subtitle: 'Hardened WebView + 12 Switchable Streaming Engines', desc: 'In-app WebView with ad-popup blocking, third-party cookie support, mixed-content compatibility, reload button, error recovery overlay, landscape fullscreen lock, and a 12-server bottom strip.' },
    settings: { title: 'Settings & Developer Screen', subtitle: 'Default Server, Local Privacy Controls & About', desc: 'Lets you pick your default streaming engine, clear watch history, recent searches, or favourites, and inspect developer details and live GitHub release status.' }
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
    const fmt = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const tickClock = () => { clockEl.textContent = fmt.format(new Date()); };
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

  /* ---------- Avengers: Doomsday Release Countdown ---------- */
  (() => {
    const target = new Date('2026-12-18T00:00:00').getTime();
    const dEl = document.getElementById('cd-days');
    const hEl = document.getElementById('cd-hours');
    const mEl = document.getElementById('cd-mins');
    const sEl = document.getElementById('cd-secs');
    if (!dEl || !hEl || !mEl || !sEl) return;
    const pad = n => String(n).padStart(2, '0');
    const updateCd = () => {
      const diff = Math.max(0, target - Date.now());
      dEl.textContent = pad(Math.floor(diff / 86400000));
      hEl.textContent = pad(Math.floor((diff % 86400000) / 3600000));
      mEl.textContent = pad(Math.floor((diff % 3600000) / 60000));
      sEl.textContent = pad(Math.floor((diff % 60000) / 1000));
    };
    updateCd();
    setInterval(updateCd, 1000);
  })();

  document.getElementById('doomsday-inspect')?.addEventListener('click', () => {
    openMediaModal('movie', 1003596);
  });
  document.getElementById('doomsday-save')?.addEventListener('click', e => {
    const added = toggleWatchlist({ id: 1003596, type: 'movie', title: 'Avengers: Doomsday', year: '2026', poster: null });
    e.currentTarget.textContent = added ? '✓ Saved to Watchlist' : '♡ Save to Watchlist';
  });

  /* ---------- Cinematic Preloader (0 -> 100%, ~3.8s) ---------- */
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

    const DURATION = 2400;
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
  shaInput?.addEventListener('change', async () => {
    const file = shaInput.files?.[0];
    if (!file || !shaResult) return;
    shaResult.className = 'sha-verifier__result';
    shaResult.textContent = `Hashing ${file.name}…`;
    try {
      const buf = await file.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', buf);
      const hex = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
      const expected = (shaEl?.textContent || APP_CONFIG.sha256).trim().toUpperCase();
      if (hex === expected) {
        shaResult.classList.add('is-match');
        shaResult.textContent = `Verified ✓ Matches official release (${hex.slice(0, 12)}…)`;
        showToast('APK checksum verified ✓');
      } else {
        shaResult.classList.add('is-mismatch');
        shaResult.textContent = `Mismatch ✕ Got ${hex.slice(0, 16)}…`;
        showToast('APK checksum mismatch');
      }
    } catch {
      shaResult.textContent = 'Could not hash file in this browser.';
    }
  });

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

  fetch('https://api.github.com/repos/arshhpersonal18/moviebox-app/releases/latest')
    .then(r => r.ok ? r.json() : null)
    .then(rel => {
      if (!rel?.tag_name) return;
      const ver = rel.tag_name.replace(/^v/, '');
      document.getElementById('dl-version').textContent = ver;
      document.getElementById('dl-title').textContent = `Moviebox ${ver} for Android`;
      if (rel.published_at) document.getElementById('dl-date').textContent = rel.published_at.slice(0, 10);
      const btn = document.getElementById('dl-btn');
      if (btn && rel.html_url) btn.href = rel.html_url;
      const apk = rel.assets?.find(a => a.name?.endsWith('.apk'));
      if (apk) {
        document.getElementById('dl-size').textContent = (apk.size / (1024 * 1024)).toFixed(2) + ' MB';
        if (btn && apk.browser_download_url) btn.href = apk.browser_download_url;
      }
      const badge = document.getElementById('dl-badge');
      const prevSeen = localStorage.getItem('mb_last_ver');
      if (badge) {
        badge.hidden = false;
        badge.textContent = prevSeen && prevSeen !== ver ? `Update available: v${ver}` : `Latest verified release: v${ver}`;
      }
      localStorage.setItem('mb_last_ver', ver);
    }).catch(() => {});

  /* ---------- TMDB Fetch + Request Counter ---------- */
  const tmdbCache = new Map();
  let tmdbReqCount = 0;
  const reqCountEl = document.getElementById('tmdb-req-count');

  function tmdbFetch(path, params = {}) {
    const qs = new URLSearchParams({ api_key: TMDB_KEY, language: 'en-US', ...params });
    const url = `${TMDB_BASE}${path}?${qs.toString()}`;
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
  function setStored(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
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
                `<a class="btn btn--primary btn--small" href="moviebox://title/${type}/${id}">Open in App</a>` +
                `<button class="btn btn--ghost btn--small" type="button" id="wl-toggle-btn">${saved ? '✓ Saved' : '♡ Save'}</button>` +
                (trailer ? `<button class="btn btn--ghost btn--small" type="button" id="watch-trailer-btn" data-yt="${trailer.key}">▶ Watch Trailer</button>` : '') +
                `<button class="btn btn--ghost btn--small" type="button" id="copy-share" data-share="${shareUrl}">Copy Share Link</button>` +
              `</div>` +
              seasonsHtml +
              `<div id="trailer-slot"></div>` +
            `</div>` +
          `</div>`;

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
      const rating = item.vote_average ? Number(item.vote_average).toFixed(1) : '—';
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
      .then(data => renderPosters(programmeGrid, data.results || [], append))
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
      if (searchStatus) searchStatus.textContent = 'Showing popular picks — type any title above to search TMDB live.';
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
      if (searchStatus) searchStatus.textContent = 'Search failed — please check your connection.';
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

  /* ---------- Server Compare, Deep Link & Copy ---------- */
  const dlType = document.getElementById('dl-type');
  const dlId = document.getElementById('dl-id');
  const dlLink = document.getElementById('deeplink-btn');
  const dlCopy = document.getElementById('deeplink-copy');
  const serverList = document.getElementById('server-tool-list');
  function updateServerTool() {
    if (!dlType || !dlId || !dlLink || !serverList) return;
    const t = dlType.value, id = Math.max(1, parseInt(dlId.value, 10) || 27205);
    dlLink.href = `moviebox://title/${t}/${id}`;
    serverList.innerHTML = APP_CONFIG.servers.map(s => {
      const u = t === 'tv' ? s.tv(id, 1, 1) : s.movie(id);
      return `<div class="server-chip"><span>${s.name}</span><a href="${u}" target="_blank" rel="noopener">Preview route ↗</a></div>`;
    }).join('');
  }
  dlType?.addEventListener('change', updateServerTool);
  dlId?.addEventListener('input', updateServerTool);
  dlCopy?.addEventListener('click', () => {
    navigator.clipboard?.writeText(dlLink.href);
    showToast(`Copied ${dlLink.href}`);
  });
  updateServerTool();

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
})();

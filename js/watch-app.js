(() => {
  'use strict';

  const TMDB_PROXY = '/api/tmdb';
  const TMDB_IMG = 'https://image.tmdb.org/t/p';
  const FALLBACK_POSTER = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 300'%3E%3Crect width='200' height='300' fill='%23101216'/%3E%3Crect x='65' y='115' width='70' height='70' rx='12' fill='none' stroke='%2300D2FF' stroke-width='4'/%3E%3Cpath d='M92 135v30l24-15z' fill='%2300D2FF'/%3E%3C/svg%3E";

  const GENRES = {
    28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime',
    99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History',
    27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi',
    53: 'Thriller', 10752: 'War', 37: 'Western', 10759: 'Action & Adventure',
    10765: 'Sci-Fi & Fantasy', 10768: 'War & Politics'
  };

  const HOME_GENRES = [
    { id: 878, name: 'Sci-Fi' },
    { id: 53, name: 'Thriller' },
    { id: 28, name: 'Action' },
    { id: 18, name: 'Drama' },
    { id: 16, name: 'Animation' },
    { id: 9648, name: 'Mystery' },
    { id: 35, name: 'Comedy' },
    { id: 27, name: 'Horror' }
  ];

  const SVG_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.14v14l11-7-11-7z"/></svg>';
  const SVG_INFO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4m0-4h.01"/></svg>';
  const SVG_CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" width="14" height="14" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>';

  const cache = new Map();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  let upcomingPage = 1;
  let catalogState = { type: 'movie', genre: '', page: 1 };
  let searchType = 'all';
  let heroItems = [];
  let heroIndex = 0;
  let heroTimer = null;
  let heroPaused = false;

  function showToast(msg) {
    const region = document.getElementById('toast-region');
    if (!region) return;
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    region.appendChild(t);
    setTimeout(() => {
      t.style.opacity = '0';
      setTimeout(() => t.remove(), 220);
    }, 2400);
  }

  function tmdbFetch(path, params = {}) {
    const qs = new URLSearchParams({ path, language: 'en-US', ...params });
    const url = `${TMDB_PROXY}?${qs.toString()}`;
    if (cache.has(url)) return cache.get(url);
    const p = fetch(url).then(r => {
      if (!r.ok) throw new Error(`TMDB ${r.status}`);
      return r.json();
    });
    cache.set(url, p);
    return p;
  }

  function getStored(key) {
    try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; }
  }
  const PREF_KEYS = new Set(['mb_watchlist', 'mb_recent', 'mb_recent_searches']);
  function preferencesAllowed() {
    return !window.MovieboxCompliance || window.MovieboxCompliance.canStorePreferences();
  }
  function setStored(key, val) {
    const clearing = Array.isArray(val) && val.length === 0;
    if (PREF_KEYS.has(key) && !preferencesAllowed() && !clearing) return false;
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch { return false; }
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
    syncHeroHeart();
    loadRecommendations();
    return idx < 0;
  }

  function renderWatchlist() {
    const countEl = document.getElementById('watchlist-count');
    const itemsEl = document.getElementById('watchlist-items');
    const list = getStored('mb_watchlist');
    if (countEl) countEl.textContent = String(list.length);
    if (!itemsEl) return;
    if (!list.length) {
      itemsEl.innerHTML = '<div class="empty-state"><p>Your watchlist is empty.</p><small>Save any film or series to watch later.</small></div>';
      return;
    }
    itemsEl.innerHTML = list.map(item => `
      <div class="drawer__item">
        <img src="${item.poster ? `${TMDB_IMG}/w185${item.poster}` : FALLBACK_POSTER}" alt="" />
        <div>
          <h4>${item.title}</h4>
          <p>${item.year || 'TBA'} · ${item.type.toUpperCase()}</p>
        </div>
        <div style="display:flex;gap:4px">
          <button type="button" class="btn btn--primary btn--xs" data-wl-play="${item.type}:${item.id}" aria-label="Play ${item.title}">${SVG_PLAY}</button>
          <button type="button" class="btn btn--ghost btn--xs" data-wl-rm="${item.type}:${item.id}" aria-label="Remove ${item.title}">${SVG_CLOSE}</button>
        </div>
      </div>`).join('');

    itemsEl.querySelectorAll('[data-wl-play]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [type, id] = btn.dataset.wlPlay.split(':');
        document.getElementById('watchlist-drawer')?.hidePopover?.();
        window.MovieboxPlayer?.open({ type, id: Number(id) });
      });
    });

    itemsEl.querySelectorAll('[data-wl-rm]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [type, id] = btn.dataset.wlRm.split(':');
        toggleWatchlist({ type, id: Number(id) });
      });
    });
  }

  const modal = document.getElementById('modal');
  const modalContent = document.getElementById('modal-content');
  function openModal(html) {
    if (!modal || !modalContent) return;
    modalContent.innerHTML = html;
    if (!modal.open) modal.showModal();
  }
  function closeModal() {
    if (modal?.open) modal.close();
  }
  modal?.addEventListener('click', e => {
    if (e.target === modal || e.target.closest('[data-close-modal]')) closeModal();
  });

  /* ---------- Redesigned Movie & TV Details Experience ---------- */
  async function openInfoModal(type, id) {
    openModal('<p style="color:var(--dim);padding:24px 0">Loading title details from TMDB…</p>');
    try {
      const d = await tmdbFetch(`/${type}/${id}`, { append_to_response: 'credits,videos,similar' });
      const title = d.title || d.name || 'Untitled';
      const year = (d.release_date || d.first_air_date || '').slice(0, 4);
      const runtime = d.runtime ? `${d.runtime} min` : (d.number_of_seasons ? `${d.number_of_seasons} seasons` : '');
      const score = d.vote_average ? `TMDB ${Number(d.vote_average).toFixed(1)}` : '';
      const genres = (d.genres || []).slice(0, 3).map(g => g.name).join(' · ');
      const poster = d.poster_path ? `${TMDB_IMG}/w500${d.poster_path}` : FALLBACK_POSTER;
      const backdrop = d.backdrop_path ? `${TMDB_IMG}/w1280${d.backdrop_path}` : poster;
      const trailer = d.videos?.results?.find(v => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'));
      const cast = (d.credits?.cast || []).slice(0, 8);
      const similar = (d.similar?.results || []).slice(0, 8);
      const saved = isInWatchlist(type, id);

      openModal(`
        <div class="details-modal">
          <div class="details-modal__backdrop"><img src="${backdrop}" alt="" /></div>
          <div class="details-modal__main">
            <img class="details-modal__poster" src="${poster}" alt="${title}" />
            <div>
              <h2 id="modal-title" class="details-modal__title serif">${title}</h2>
              <p class="details-modal__meta">${[year, runtime, score, genres].filter(Boolean).join(' · ')}</p>
              <p class="details-modal__overview">${d.overview || 'No overview available.'}</p>
              <div class="details-modal__actions">
                <button type="button" class="btn btn--primary" id="info-watch-now">${SVG_PLAY} Watch Now</button>
                <button type="button" class="btn btn--ghost" id="info-save-wl">${saved ? 'Saved in Watchlist' : 'Save to Watchlist'}</button>
                ${trailer ? `<button type="button" class="btn btn--ghost" id="info-trailer-btn" data-yt="${trailer.key}">Watch Trailer</button>` : ''}
              </div>
              ${cast.length ? `<div class="player-cast">${cast.map(c => `<span class="player-cast-pill">${c.name}</span>`).join('')}</div>` : ''}
            </div>
          </div>
          <div id="info-trailer-slot"></div>
          ${similar.length ? `
            <div class="player-similar-wrap">
              <h2>Similar Titles</h2>
              <div class="player-similar">
                ${similar.map(s => `
                  <button type="button" class="sim-card" data-modal-sim="${s.id}">
                    <img src="${s.poster_path ? `${TMDB_IMG}/w342${s.poster_path}` : FALLBACK_POSTER}" alt="${s.title || s.name}" loading="lazy" />
                    <span>${s.title || s.name}</span>
                  </button>`).join('')}
              </div>
            </div>` : ''}
        </div>`);

      document.getElementById('info-watch-now')?.addEventListener('click', () => {
        closeModal();
        window.MovieboxPlayer?.open({ type, id: Number(id) });
      });
      document.getElementById('info-save-wl')?.addEventListener('click', e => {
        const added = toggleWatchlist({ id: Number(id), type, title, year, poster: d.poster_path });
        e.currentTarget.textContent = added ? 'Saved in Watchlist' : 'Save to Watchlist';
      });
      document.getElementById('info-trailer-btn')?.addEventListener('click', e => {
        const key = e.currentTarget.dataset.yt;
        const slot = document.getElementById('info-trailer-slot');
        if (slot && key) {
          slot.innerHTML = `<iframe class="details-modal__trailer" src="https://www.youtube-nocookie.com/embed/${key}?autoplay=1" allow="autoplay; encrypted-media" allowfullscreen title="${title} trailer"></iframe>`;
          e.currentTarget.remove();
        }
      });
      modalContent.querySelectorAll('[data-modal-sim]').forEach(btn => {
        btn.addEventListener('click', () => openInfoModal(type, Number(btn.dataset.modalSim)));
      });
    } catch {
      openModal('<div class="empty-state"><p>Could not load details from TMDB.</p></div>');
    }
  }

  /* ---------- Cinematic Featured Hero ---------- */
  function syncHeroHeart() {
    const item = heroItems[heroIndex];
    const btn = document.getElementById('hero-save-btn');
    if (!item || !btn) return;
    const type = item.media_type || (item.first_air_date ? 'tv' : 'movie');
    btn.setAttribute('aria-pressed', String(isInWatchlist(type, item.id)));
  }

  function renderHeroSlide(index, immediate = false) {
    if (!heroItems.length) return;
    heroIndex = (index + heroItems.length) % heroItems.length;
    const item = heroItems[heroIndex];
    const type = item.media_type || (item.first_air_date ? 'tv' : 'movie');
    const title = item.title || item.name || 'Untitled';
    const year = (item.release_date || item.first_air_date || '').slice(0, 4);
    const score = item.vote_average ? Number(item.vote_average).toFixed(1) : '';
    const genres = (item.genre_ids || []).map(id => GENRES[id]).filter(Boolean).slice(0, 3).join(' · ');

    document.querySelectorAll('.cine-hero__slide').forEach((el, i) => el.classList.toggle('is-active', i === heroIndex));
    document.querySelectorAll('.cine-dot').forEach((dot, i) => {
      dot.classList.toggle('is-active', i === heroIndex);
      dot.setAttribute('aria-selected', String(i === heroIndex));
    });

    const content = document.getElementById('cine-hero-content');
    const applyText = () => {
      const metaEl = document.getElementById('cine-hero-meta');
      const titleEl = document.getElementById('cine-hero-title');
      const overviewEl = document.getElementById('cine-hero-overview');
      if (metaEl) {
        metaEl.innerHTML = [
          score ? `<span class="cine-hero__rating">TMDB ${score}</span>` : '',
          year ? `<span>${year}</span>` : '',
          `<span>${type === 'tv' ? 'Series' : 'Film'}</span>`,
          genres ? `<span>${genres}</span>` : ''
        ].filter(Boolean).join('<span class="cine-hero__dot">·</span>');
      }
      if (titleEl) titleEl.textContent = title;
      if (overviewEl) overviewEl.textContent = item.overview || '';
      syncHeroHeart();
      content?.classList.remove('is-swapping');
    };

    if (immediate || reducedMotion || !content) applyText();
    else {
      content.classList.add('is-swapping');
      setTimeout(applyText, 180);
    }
  }

  function startHeroAuto() {
    clearInterval(heroTimer);
    if (reducedMotion) return;
    heroTimer = setInterval(() => {
      if (!heroPaused && !document.body.classList.contains('is-playing')) renderHeroSlide(heroIndex + 1);
    }, 7000);
  }

  function initHero(items) {
    heroItems = items.filter(x => x.backdrop_path && (x.title || x.name)).slice(0, 5);
    const mediaEl = document.getElementById('cine-hero-media');
    const dotsEl = document.getElementById('cine-hero-dots');
    if (!heroItems.length || !mediaEl || !dotsEl) return;

    mediaEl.innerHTML = heroItems.map((item, i) => `
      <div class="cine-hero__slide ${i === 0 ? 'is-active' : ''}">
        <img src="${TMDB_IMG}/w1280${item.backdrop_path}" alt="${item.title || item.name}" loading="${i === 0 ? 'eager' : 'lazy'}" />
      </div>`).join('');

    dotsEl.innerHTML = heroItems.map((item, i) => `
      <button type="button" class="cine-dot ${i === 0 ? 'is-active' : ''}" role="tab" aria-selected="${i === 0}" aria-label="Featured title ${i + 1}: ${item.title || item.name}" data-hero-dot="${i}"></button>`).join('');

    dotsEl.querySelectorAll('[data-hero-dot]').forEach(dot => {
      dot.addEventListener('click', () => renderHeroSlide(Number(dot.dataset.heroDot)));
    });
    document.getElementById('hero-prev')?.addEventListener('click', () => renderHeroSlide(heroIndex - 1));
    document.getElementById('hero-next')?.addEventListener('click', () => renderHeroSlide(heroIndex + 1));

    document.getElementById('hero-watch-btn')?.addEventListener('click', () => {
      const item = heroItems[heroIndex];
      if (!item) return;
      window.MovieboxPlayer?.open({ type: item.media_type || (item.first_air_date ? 'tv' : 'movie'), id: Number(item.id) });
    });
    document.getElementById('hero-info-btn')?.addEventListener('click', () => {
      const item = heroItems[heroIndex];
      if (!item) return;
      openInfoModal(item.media_type || (item.first_air_date ? 'tv' : 'movie'), item.id);
    });
    document.getElementById('hero-save-btn')?.addEventListener('click', () => {
      const item = heroItems[heroIndex];
      if (!item) return;
      const type = item.media_type || (item.first_air_date ? 'tv' : 'movie');
      toggleWatchlist({ id: Number(item.id), type, title: item.title || item.name, year: (item.release_date || item.first_air_date || '').slice(0, 4), poster: item.poster_path });
    });

    const heroEl = document.getElementById('cine-hero');
    heroEl?.addEventListener('mouseenter', () => { heroPaused = true; });
    heroEl?.addEventListener('mouseleave', () => { heroPaused = false; });
    heroEl?.addEventListener('focusin', () => { heroPaused = true; });
    heroEl?.addEventListener('focusout', () => { heroPaused = false; });

    if (finePointer && !reducedMotion && heroEl) {
      heroEl.addEventListener('mousemove', e => {
        const r = heroEl.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width - 0.5) * -14;
        const y = ((e.clientY - r.top) / r.height - 0.5) * -10;
        mediaEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(1.02)`;
      });
      heroEl.addEventListener('mouseleave', () => { mediaEl.style.transform = ''; });
    }

    renderHeroSlide(0, true);
    startHeroAuto();
  }

  /* ---------- Cards, Skeletons & Rails ---------- */
  function renderSkeletons(el, count = 8) {
    if (!el) return;
    el.innerHTML = Array.from({ length: count }, () => '<div class="skel-card" aria-hidden="true"></div>').join('');
  }

  function createCard(item, { forcedType, rank } = {}) {
    const type = item.media_type || forcedType || (item.first_air_date ? 'tv' : 'movie');
    const title = item.title || item.name || 'Untitled';
    const year = (item.release_date || item.first_air_date || '').slice(0, 4);
    const score = item.vote_average ? Number(item.vote_average).toFixed(1) : '';
    const poster = item.poster_path ? `${TMDB_IMG}/w342${item.poster_path}` : FALLBACK_POSTER;

    const card = document.createElement('article');
    card.className = rank ? 'cine-card cine-card--ranked' : 'cine-card';

    const innerHtml = `
      <div class="cine-card__poster">
        <img src="${poster}" alt="${title}" loading="lazy" />
        ${score ? `<span class="cine-card__badge">${score}</span>` : ''}
        <div class="cine-card__overlay">
          <div class="cine-card__actions">
            <button type="button" class="cine-card__play-pill" data-card-play>${SVG_PLAY} Watch</button>
            <button type="button" class="cine-card__info-btn" data-card-info aria-label="More info on ${title}">${SVG_INFO}</button>
          </div>
        </div>
      </div>
      <h3 class="cine-card__title">${title}</h3>
      <p class="cine-card__meta">${[year, type === 'tv' ? 'Series' : 'Film'].filter(Boolean).join(' · ')}</p>`;

    card.innerHTML = rank
      ? `<span class="cine-card__rank">${rank}</span><div class="cine-card__body">${innerHtml}</div>`
      : innerHtml;

    const img = card.querySelector('img');
    if (img) {
      if (img.complete) img.classList.add('is-loaded');
      else img.addEventListener('load', () => img.classList.add('is-loaded'), { once: true });
    }

    card.querySelector('[data-card-play]')?.addEventListener('click', e => {
      e.stopPropagation();
      document.getElementById('search-modal')?.close?.();
      window.MovieboxPlayer?.open({ type, id: Number(item.id) });
    });
    card.querySelector('[data-card-info]')?.addEventListener('click', e => {
      e.stopPropagation();
      document.getElementById('search-modal')?.close?.();
      openInfoModal(type, item.id);
    });
    card.querySelector('.cine-card__poster')?.addEventListener('click', () => {
      document.getElementById('search-modal')?.close?.();
      window.MovieboxPlayer?.open({ type, id: Number(item.id) });
    });

    return card;
  }

  async function loadRail(containerId, path, opts = {}) {
    const el = document.getElementById(containerId);
    if (!el) return [];
    renderSkeletons(el, opts.limit || 8);
    try {
      const data = await tmdbFetch(path, opts.params || {});
      const items = (data.results || []).filter(x => x.media_type !== 'person' && (x.title || x.name));
      el.innerHTML = '';
      const frag = document.createDocumentFragment();
      items.slice(0, opts.limit || 16).forEach((item, idx) => {
        frag.appendChild(createCard(item, { forcedType: opts.forcedType, rank: opts.ranked ? idx + 1 : undefined }));
      });
      el.appendChild(frag);
      return items;
    } catch {
      el.innerHTML = '<div class="empty-state"><p>Could not load titles from TMDB.</p></div>';
      return [];
    }
  }

  async function loadRecommendations() {
    const sec = document.getElementById('sec-recommended');
    const rail = document.getElementById('rail-recommended');
    const titleEl = document.getElementById('recommended-title');
    if (!sec || !rail) return;

    const seed = getStored('mb_continue_v1')[0] || getStored('mb_watchlist')[0];
    if (!seed) { sec.hidden = true; return; }

    try {
      const data = await tmdbFetch(`/${seed.type}/${seed.id}/recommendations`);
      const items = (data.results || []).slice(0, 14);
      if (!items.length) { sec.hidden = true; return; }
      sec.hidden = false;
      if (titleEl) titleEl.innerHTML = `Because you watched <em>${seed.title}</em>`;
      rail.innerHTML = '';
      const frag = document.createDocumentFragment();
      items.forEach(item => frag.appendChild(createCard(item, { forcedType: seed.type })));
      rail.appendChild(frag);
    } catch {
      sec.hidden = true;
    }
  }

  function initHomeGenres() {
    const pills = document.getElementById('home-genre-pills');
    if (!pills) return;
    pills.innerHTML = HOME_GENRES.map((g, i) => `<button type="button" class="filter-pill ${i === 0 ? 'is-active' : ''}" data-hg="${g.id}">${g.name}</button>`).join('');
    loadRail('rail-genre', '/discover/movie', { forcedType: 'movie', params: { with_genres: String(HOME_GENRES[0].id), sort_by: 'popularity.desc' } });

    pills.addEventListener('click', e => {
      const btn = e.target.closest('[data-hg]');
      if (!btn) return;
      pills.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      loadRail('rail-genre', '/discover/movie', { forcedType: 'movie', params: { with_genres: btn.dataset.hg, sort_by: 'popularity.desc' } });
    });
  }

  async function loadUpcoming(append = false) {
    const grid = document.getElementById('grid-upcoming');
    const moreBtn = document.getElementById('wb-load-more');
    if (!grid) return;
    if (!append) { upcomingPage = 1; renderSkeletons(grid, 10); }
    try {
      const data = await tmdbFetch('/movie/upcoming', { page: String(upcomingPage) });
      if (!append) grid.innerHTML = '';
      const frag = document.createDocumentFragment();
      (data.results || []).forEach(item => frag.appendChild(createCard(item, { forcedType: 'movie' })));
      grid.appendChild(frag);
      if (moreBtn) moreBtn.hidden = upcomingPage >= (data.total_pages || 1);
    } catch {
      if (!append) grid.innerHTML = '<div class="empty-state"><p>Could not load upcoming releases.</p></div>';
    }
  }

  /* ---------- Catalog Switching (Discover / Movies / Series) ---------- */
  async function loadCatalogGrid(append = false) {
    const grid = document.getElementById('wb-catalog-grid');
    const moreBtn = document.getElementById('wb-catalog-more');
    if (!grid) return;
    if (!append) { catalogState.page = 1; renderSkeletons(grid, 12); }
    const path = catalogState.genre ? `/discover/${catalogState.type}` : `/${catalogState.type}/popular`;
    const params = { page: String(catalogState.page), sort_by: 'popularity.desc' };
    if (catalogState.genre) params.with_genres = catalogState.genre;
    try {
      const data = await tmdbFetch(path, params);
      if (!append) grid.innerHTML = '';
      const frag = document.createDocumentFragment();
      (data.results || []).forEach(item => frag.appendChild(createCard(item, { forcedType: catalogState.type })));
      grid.appendChild(frag);
      if (moreBtn) moreBtn.hidden = catalogState.page >= (data.total_pages || 1);
    } catch {}
  }

  function switchCatalogMode(mode) {
    window.MovieboxPlayer?.close?.();
    const heroEl = document.getElementById('cine-hero');
    const railsEl = document.getElementById('cine-rails');
    const catSec = document.getElementById('wb-catalog-sec');
    const catTitle = document.getElementById('wb-catalog-title');
    const catGenres = document.getElementById('catalog-genres');

    document.querySelectorAll('.wb-nav__btn').forEach(b => b.classList.remove('is-active'));
    if (mode === 'browse') {
      document.getElementById('wb-nav-browse')?.classList.add('is-active');
      if (heroEl) heroEl.hidden = false;
      if (railsEl) railsEl.hidden = false;
      if (catSec) catSec.hidden = true;
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
      return;
    }

    document.getElementById(mode === 'movie' ? 'wb-nav-movies' : 'wb-nav-tv')?.classList.add('is-active');
    if (heroEl) heroEl.hidden = true;
    if (railsEl) railsEl.hidden = true;
    if (catSec) catSec.hidden = false;
    if (catTitle) catTitle.textContent = mode === 'movie' ? 'All Films' : 'All Series';
    catalogState = { type: mode, genre: '', page: 1 };

    if (catGenres) {
      catGenres.innerHTML = `<button type="button" class="filter-pill is-active" data-cg="">All</button>` +
        HOME_GENRES.map(g => `<button type="button" class="filter-pill" data-cg="${g.id}">${g.name}</button>`).join('');
    }
    loadCatalogGrid(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  /* ---------- Smart Search & Local Natural-Language Discovery ---------- */
  function renderRecentSearches() {
    const el = document.getElementById('search-recent');
    if (!el) return;
    const list = getStored('mb_recent_searches');
    el.hidden = !list.length;
    if (!list.length) return;
    el.innerHTML = '<span>Recent:</span>' + list.map(q => `<button type="button" class="filter-pill" data-rq="${q}">${q}</button>`).join('');
    el.querySelectorAll('[data-rq]').forEach(btn => {
      btn.addEventListener('click', () => {
        const input = document.getElementById('wb-search-input');
        if (input) { input.value = btn.dataset.rq; executeDiscovery(btn.dataset.rq); }
      });
    });
  }

  function saveRecentSearch(q) {
    if (q.length < 3) return;
    const list = [q, ...getStored('mb_recent_searches').filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 5);
    setStored('mb_recent_searches', list);
    renderRecentSearches();
  }

  async function executeDiscovery(rawQuery) {
    const resultsEl = document.getElementById('search-results');
    const intentEl = document.getElementById('search-intent');
    if (!resultsEl || !intentEl) return;

    const q = rawQuery.trim();
    if (!q) {
      intentEl.hidden = true;
      resultsEl.innerHTML = '';
      return;
    }

    saveRecentSearch(q);
    renderSkeletons(resultsEl, 6);
    const lower = q.toLowerCase();

    const simMatch = lower.match(/(?:similar to|like)\s+(.+)/);
    if (simMatch && simMatch[1]) {
      const target = simMatch[1].trim();
      intentEl.hidden = false;
      intentEl.textContent = `TMDB Discovery: Finding titles similar to “${target}”…`;
      try {
        const found = await tmdbFetch('/search/multi', { query: target });
        const first = (found.results || []).find(x => x.media_type === 'movie' || x.media_type === 'tv');
        if (first) {
          const rec = await tmdbFetch(`/${first.media_type}/${first.id}/recommendations`);
          const items = rec.results || [];
          intentEl.textContent = `TMDB Recommendations based on “${first.title || first.name}”`;
          resultsEl.innerHTML = '';
          if (items.length) {
            items.slice(0, 12).forEach(item => resultsEl.appendChild(createCard(item, { forcedType: first.media_type })));
            return;
          }
        }
      } catch {}
    }

    const nlRules = [
      { test: /plot twist|mind.?blow|twist/, type: 'movie', genres: '9648,53,878', label: 'Mystery, Thriller & Sci-Fi sorted by top TMDB rating' },
      { test: /suspense|tense|thriller/, type: lower.includes('series') || lower.includes('show') ? 'tv' : 'movie', genres: '53,80,9648', label: 'Suspense & Thriller titles sorted by TMDB rating' },
      { test: /cinematography|visual|epic/, type: 'movie', genres: '878,12,18', label: 'Visually acclaimed Sci-Fi, Adventure & Drama' },
      { test: /funny|comedy|laugh/, type: lower.includes('series') ? 'tv' : 'movie', genres: '35', label: 'Top-rated Comedy titles' },
      { test: /scary|horror|creepy/, type: 'movie', genres: '27,53', label: 'Top-rated Horror & Thriller titles' },
      { test: /sci-fi|space|future/, type: lower.includes('series') ? 'tv' : 'movie', genres: '878', label: 'Top-rated Sci-Fi titles' }
    ];

    const matchedRule = nlRules.find(r => r.test.test(lower));
    if (matchedRule) {
      const targetType = searchType === 'all' ? matchedRule.type : searchType;
      intentEl.hidden = false;
      intentEl.textContent = `TMDB Discovery: ${matchedRule.label}`;
      try {
        const data = await tmdbFetch(`/discover/${targetType}`, { with_genres: matchedRule.genres, sort_by: 'vote_average.desc', 'vote_count.gte': '400' });
        resultsEl.innerHTML = '';
        (data.results || []).slice(0, 12).forEach(item => resultsEl.appendChild(createCard(item, { forcedType: targetType })));
        return;
      } catch {}
    }

    intentEl.hidden = true;
    try {
      const endpoint = searchType === 'all' ? '/search/multi' : `/search/${searchType}`;
      const data = await tmdbFetch(endpoint, { query: q, page: '1' });
      const items = (data.results || []).filter(x => x.media_type !== 'person' && (x.title || x.name));
      resultsEl.innerHTML = '';
      if (!items.length) {
        resultsEl.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><p>No titles found for “' + q + '”.</p><small>Try a broader keyword or one of the discovery prompts above.</small></div>';
        return;
      }
      items.slice(0, 15).forEach(item => resultsEl.appendChild(createCard(item, { forcedType: searchType === 'all' ? undefined : searchType })));
    } catch {
      resultsEl.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><p>Search failed. Check your connection.</p></div>';
    }
  }

  /* ---------- Motion & Init ---------- */
  function initMotion() {
    const header = document.getElementById('wb-header');
    const onScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      document.documentElement.style.setProperty('--scroll-p', (scrollY / max).toFixed(4));
      header?.classList.toggle('is-scrolled', scrollY > 36);
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const reveals = document.querySelectorAll('[data-reveal]');
    if (reducedMotion || !('IntersectionObserver' in window)) {
      reveals.forEach(el => el.classList.add('is-visible'));
    } else {
      const io = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
      reveals.forEach(el => io.observe(el));
    }

    if (finePointer && !reducedMotion) {
      document.querySelectorAll('[data-magnetic]').forEach(btn => {
        btn.addEventListener('mousemove', e => {
          const r = btn.getBoundingClientRect();
          btn.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * 0.14).toFixed(1)}px, ${((e.clientY - r.top - r.height / 2) * 0.14).toFixed(1)}px)`;
        });
        btn.addEventListener('mouseleave', () => { btn.style.transform = ''; });
      });
    }

    document.querySelectorAll('[data-rail-prev], [data-rail-next]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rail = document.getElementById(btn.dataset.railPrev || btn.dataset.railNext);
        if (!rail) return;
        const dir = btn.dataset.railNext ? 1 : -1;
        rail.scrollBy({ left: dir * Math.max(320, rail.clientWidth * 0.78), behavior: reducedMotion ? 'auto' : 'smooth' });
      });
    });
  }

  function initTheme() {
    const saved = localStorage.getItem('mb_theme') || 'dark';
    document.documentElement.dataset.theme = saved;
    document.getElementById('wb-theme-btn')?.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('mb_theme', next); } catch {}
    });
  }

  async function init() {
    initTheme();
    initMotion();
    renderWatchlist();
    renderRecentSearches();

    const searchModal = document.getElementById('search-modal');
    const searchInput = document.getElementById('wb-search-input');
    const openSearch = () => { searchModal?.showModal(); searchInput?.focus(); };

    document.getElementById('wb-search-open')?.addEventListener('click', openSearch);
    document.getElementById('search-modal-close')?.addEventListener('click', () => searchModal?.close());
    searchModal?.addEventListener('click', e => { if (e.target === searchModal) searchModal.close(); });

    document.getElementById('search-type-pills')?.addEventListener('click', e => {
      const btn = e.target.closest('[data-s-type]');
      if (!btn) return;
      searchType = btn.dataset.sType;
      document.querySelectorAll('[data-s-type]').forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      if (searchInput?.value.trim()) executeDiscovery(searchInput.value);
    });

    document.getElementById('search-prompts')?.addEventListener('click', e => {
      const btn = e.target.closest('[data-prompt]');
      if (!btn || !searchInput) return;
      searchInput.value = btn.dataset.prompt;
      executeDiscovery(btn.dataset.prompt);
    });

    let searchTimer = null;
    searchInput?.addEventListener('input', e => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => executeDiscovery(e.target.value), 320);
    });

    document.getElementById('wb-nav-browse')?.addEventListener('click', () => switchCatalogMode('browse'));
    document.getElementById('wb-nav-movies')?.addEventListener('click', () => switchCatalogMode('movie'));
    document.getElementById('wb-nav-tv')?.addEventListener('click', () => switchCatalogMode('tv'));
    document.getElementById('wb-nav-watchlist')?.addEventListener('click', () => document.getElementById('watchlist-drawer')?.togglePopover?.());
    document.getElementById('watchlist-close')?.addEventListener('click', () => document.getElementById('watchlist-drawer')?.hidePopover?.());
    document.getElementById('watchlist-clear')?.addEventListener('click', () => { setStored('mb_watchlist', []); renderWatchlist(); showToast('Watchlist cleared'); });
    document.getElementById('watchlist-share')?.addEventListener('click', () => {
      const list = getStored('mb_watchlist');
      if (!list.length) { showToast('Add titles first'); return; }
      navigator.clipboard?.writeText(`${location.origin}/?list=${list.map(x => `${x.type}:${x.id}`).join(',')}`);
      showToast('Shareable watchlist URL copied');
    });

    document.getElementById('catalog-genres')?.addEventListener('click', e => {
      const btn = e.target.closest('[data-cg]');
      if (!btn) return;
      document.querySelectorAll('#catalog-genres .filter-pill').forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      catalogState.genre = btn.dataset.cg;
      loadCatalogGrid(false);
    });
    document.getElementById('wb-catalog-more')?.addEventListener('click', () => { catalogState.page += 1; loadCatalogGrid(true); });
    document.getElementById('wb-load-more')?.addEventListener('click', () => { upcomingPage += 1; loadUpcoming(true); });

    const mobileBtn = document.getElementById('wb-mobile-menu-btn');
    const mobileNav = document.getElementById('wb-mobile-nav');
    mobileBtn?.addEventListener('click', () => {
      const open = mobileNav.hidden;
      mobileNav.hidden = !open;
      mobileBtn.setAttribute('aria-expanded', String(open));
    });
    mobileNav?.addEventListener('click', e => {
      const btn = e.target.closest('[data-m-nav]');
      if (!btn) return;
      mobileNav.hidden = true;
      const target = btn.dataset.mNav;
      if (target === 'browse') switchCatalogMode('browse');
      else if (target === 'movies') switchCatalogMode('movie');
      else if (target === 'tv') switchCatalogMode('tv');
      else if (target === 'watchlist') document.getElementById('watchlist-drawer')?.togglePopover?.();
      else if (target === 'search') openSearch();
    });

    document.addEventListener('keydown', e => {
      const typing = e.target.matches('input, textarea, select');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchModal?.open ? searchModal.close() : openSearch(); }
      else if (!typing && e.key === '/') { e.preventDefault(); openSearch(); }
    });

    document.querySelectorAll('a[href="./"]').forEach(a => {
      a.addEventListener('click', e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (CSS.supports('view-transition-name: none')) return;
        e.preventDefault();
        document.body.classList.add('is-leaving');
        setTimeout(() => { location.href = a.href; }, 210);
      });
    });

    const [trending] = await Promise.all([
      loadRail('rail-trending', '/trending/all/day', { limit: 16 }),
      loadRail('rail-movies', '/movie/popular', { forcedType: 'movie', limit: 16 }),
      loadRail('rail-tv', '/tv/popular', { forcedType: 'tv', limit: 16 }),
      loadRail('rail-top', '/movie/top_rated', { forcedType: 'movie', ranked: true, limit: 10 }),
      loadUpcoming(false),
      loadRecommendations()
    ]);

    initHomeGenres();
    initHero(trending);
  }

  window.MovieboxApp = {
    TMDB_IMG, FALLBACK_POSTER, tmdbFetch, showToast, openModal, closeModal,
    toggleWatchlist, isInWatchlist, renderWatchlist, getStored, setStored
  };

  init();
  window.MovieboxCompliance?.init?.();
  window.MovieboxPlayer?.init?.();
})();

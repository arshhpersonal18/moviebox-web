(() => {
  'use strict';

  const CONTINUE_KEY = 'mb_continue_v1';
  const DEFAULT_SERVER_KEY = 'mb_default_server';
  const SANDBOX_TOKENS = 'allow-scripts allow-same-origin allow-forms allow-presentation';

  const state = {
    active: false,
    type: 'movie',
    id: null,
    season: 1,
    episode: 1,
    serverId: 'vidlink',
    shieldOn: false,
    theater: false,
    episodesOpen: false,
    details: null,
    seasonEpisodes: []
  };

  function getDefaultServer() {
    try {
      return localStorage.getItem(DEFAULT_SERVER_KEY) || 'vidlink';
    } catch {
      return 'vidlink';
    }
  }

  function setDefaultServer(id) {
    if (window.MovieboxCompliance && !window.MovieboxCompliance.canStorePreferences()) {
      window.MovieboxApp?.showToast?.('Preferences are off. Allow them in Cookie Preferences to change the default server.');
      return;
    }
    try {
      localStorage.setItem(DEFAULT_SERVER_KEY, id);
    } catch {}
    window.MovieboxApp?.showToast?.(`Default server set to ${window.MovieboxServers.byId(id).name}`);
    renderServers();
  }

  function getContinueList() {
    try {
      return JSON.parse(localStorage.getItem(CONTINUE_KEY) || '[]');
    } catch {
      return [];
    }
  }

  function saveContinueItem(item) {
    if (window.MovieboxCompliance && !window.MovieboxCompliance.canStorePreferences()) return;
    const list = getContinueList().filter(x => !(x.type === item.type && Number(x.id) === Number(item.id)));
    list.unshift({ ...item, updatedAt: Date.now() });
    try {
      localStorage.setItem(CONTINUE_KEY, JSON.stringify(list.slice(0, 16)));
    } catch {}
    renderContinueWatching();
  }

  function removeContinueItem(type, id) {
    const list = getContinueList().filter(x => !(x.type === type && Number(x.id) === Number(id)));
    try {
      localStorage.setItem(CONTINUE_KEY, JSON.stringify(list));
    } catch {}
    renderContinueWatching();
  }

  function renderContinueWatching() {
    const sec = document.getElementById('continue-watching');
    const strip = document.getElementById('continue-strip');
    if (!sec || !strip) return;
    const list = getContinueList();
    sec.hidden = !list.length;
    if (!list.length) {
      strip.innerHTML = '';
      return;
    }
    const IMG = window.MovieboxApp?.TMDB_IMG || 'https://image.tmdb.org/t/p';
    const FALLBACK = window.MovieboxApp?.FALLBACK_POSTER || '';
    strip.innerHTML = list.map(item => {
      const poster = item.poster ? `${IMG}/w342${item.poster}` : FALLBACK;
      const badge = item.type === 'tv' ? `S${item.season} · E${item.episode}` : (item.year || 'Movie');
      return `
        <article class="continue-card">
          <button type="button" class="continue-card__play" data-cw-play="${item.type}:${item.id}:${item.season || 1}:${item.episode || 1}">
            <img src="${poster}" alt="${item.title}" loading="lazy" />
            <span class="continue-card__pill">${badge}</span>
            <span class="continue-card__overlay" aria-hidden="true">Resume</span>
          </button>
          <div class="continue-card__meta">
            <div>
              <h3>${item.title}</h3>
              <p>${item.serverName || 'VidLink HD'}</p>
            </div>
            <button type="button" class="icon-btn continue-card__rm" data-cw-rm="${item.type}:${item.id}" aria-label="Remove ${item.title}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="13" height="13" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
          </div>
        </article>`;
    }).join('');

    strip.querySelectorAll('[data-cw-play]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [type, id, s, e] = btn.dataset.cwPlay.split(':');
        open({ type, id: Number(id), season: Number(s) || 1, episode: Number(e) || 1 });
      });
    });

    strip.querySelectorAll('[data-cw-rm]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [type, id] = btn.dataset.cwRm.split(':');
        removeContinueItem(type, Number(id));
      });
    });
  }

  function applyIframeSource() {
    const iframe = document.getElementById('player-iframe');
    const loading = document.getElementById('player-loading');
    const shieldBtn = document.getElementById('player-shield-btn');
    const shieldLabel = document.getElementById('player-shield-label');
    if (!iframe) return;

    if (loading) loading.hidden = false;
    iframe.onload = () => { if (loading) loading.hidden = true; };

    const url = window.MovieboxServers.buildUrl(
      state.serverId,
      state.type,
      state.id,
      state.season,
      state.episode
    );

    if (state.shieldOn) {
      iframe.setAttribute('sandbox', SANDBOX_TOKENS);
    } else {
      iframe.removeAttribute('sandbox');
    }

    if (shieldBtn && shieldLabel) {
      shieldBtn.setAttribute('aria-pressed', String(state.shieldOn));
      shieldBtn.classList.toggle('is-active', state.shieldOn);
      shieldLabel.textContent = state.shieldOn ? 'Sandbox: ON' : 'Sandbox: OFF';
    }

    iframe.src = url;
  }

  function renderServers() {
    const container = document.getElementById('player-servers');
    if (!container) return;
    const defId = getDefaultServer();
    container.innerHTML = window.MovieboxServers.ALL.map(srv => {
      const active = srv.id === state.serverId;
      const isDef = srv.id === defId;
      return `
        <button type="button" class="srv-pill ${active ? 'is-active' : ''}" data-srv-id="${srv.id}">
          <span class="srv-pill__name">${srv.name}</span>
          <span class="srv-pill__badge">${isDef ? 'Default' : srv.badge}</span>
        </button>`;
    }).join('');

    container.querySelectorAll('[data-srv-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const srv = window.MovieboxServers.byId(btn.dataset.srvId);
        state.serverId = srv.id;
        renderServers();
        applyIframeSource();
        persistProgress();
        window.MovieboxApp?.showToast?.(`Switched to ${srv.name}`);
      });
    });
  }

  function persistProgress() {
    if (!state.details) return;
    const d = state.details;
    const title = d.title || d.name || 'Untitled';
    const year = (d.release_date || d.first_air_date || '').slice(0, 4);
    const srv = window.MovieboxServers.byId(state.serverId);
    saveContinueItem({
      id: Number(state.id),
      type: state.type,
      title,
      year,
      poster: d.poster_path,
      season: state.season,
      episode: state.episode,
      serverId: state.serverId,
      serverName: srv.name
    });
  }

  function syncUrl() {
    const param = state.type === 'tv'
      ? `tv:${state.id}:${state.season}:${state.episode}`
      : `movie:${state.id}`;
    const url = new URL(location.href);
    url.searchParams.set('watch', param);
    history.replaceState(null, '', url.toString());
  }

  function clearUrlParam() {
    const url = new URL(location.href);
    if (!url.searchParams.has('watch')) return;
    url.searchParams.delete('watch');
    history.replaceState(null, '', url.toString());
  }

  async function loadSeasonEpisodes(seasonNum) {
    const listEl = document.getElementById('player-episode-list');
    if (!listEl || state.type !== 'tv') return;
    listEl.innerHTML = '<p class="player-ep-empty">Loading episodes…</p>';
    try {
      const data = await window.MovieboxApp.tmdbFetch(`/tv/${state.id}/season/${seasonNum}`);
      state.seasonEpisodes = data.episodes || [];
      const IMG = window.MovieboxApp.TMDB_IMG;
      if (!state.seasonEpisodes.length) {
        listEl.innerHTML = '<p class="player-ep-empty">No episodes found for this season.</p>';
        return;
      }
      listEl.innerHTML = state.seasonEpisodes.map(ep => {
        const active = Number(ep.episode_number) === Number(state.episode) && Number(seasonNum) === Number(state.season);
        const thumb = ep.still_path ? `${IMG}/w300${ep.still_path}` : '';
        return `
          <button type="button" class="ep-card ${active ? 'is-active' : ''}" data-ep-num="${ep.episode_number}">
            ${thumb ? `<img class="ep-card__thumb" src="${thumb}" alt="" loading="lazy" />` : '<div class="ep-card__thumb ep-card__thumb--empty">EP ' + ep.episode_number + '</div>'}
            <div class="ep-card__body">
              <div class="ep-card__top">
                <span class="ep-card__num">E${ep.episode_number}</span>
                ${ep.runtime ? `<span class="ep-card__rt">${ep.runtime}m</span>` : ''}
              </div>
              <h4 class="ep-card__title">${ep.name || `Episode ${ep.episode_number}`}</h4>
              <p class="ep-card__overview">${ep.overview || 'No summary available.'}</p>
            </div>
          </button>`;
      }).join('');

      listEl.querySelectorAll('[data-ep-num]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.season = Number(seasonNum);
          state.episode = Number(btn.dataset.epNum);
          updateEpisodeHeader();
          loadSeasonEpisodes(state.season);
          applyIframeSource();
          persistProgress();
          syncUrl();
        });
      });
    } catch {
      listEl.innerHTML = '<p class="player-ep-empty">Could not load episodes from TMDB.</p>';
    }
  }

  function updateEpisodeHeader() {
    const badge = document.getElementById('player-ep-badge');
    const prevBtn = document.getElementById('player-prev-ep');
    const nextBtn = document.getElementById('player-next-ep');
    const drawerBtn = document.getElementById('player-episodes-toggle');
    const isTv = state.type === 'tv';

    if (badge) {
      badge.hidden = !isTv;
      if (isTv) badge.textContent = `Season ${state.season} · Episode ${state.episode}`;
    }
    if (prevBtn) prevBtn.hidden = !isTv;
    if (nextBtn) nextBtn.hidden = !isTv;
    if (drawerBtn) drawerBtn.hidden = !isTv;

    const epDrawer = document.getElementById('player-episodes-panel');
    if (epDrawer && !isTv) {
      epDrawer.hidden = true;
      state.episodesOpen = false;
    }
  }

  function stepEpisode(delta) {
    if (state.type !== 'tv') return;
    const next = state.episode + delta;
    if (next < 1) return;
    if (state.seasonEpisodes.length && next > state.seasonEpisodes.length) {
      const seasons = (state.details?.seasons || []).filter(s => s.season_number > 0);
      const nextSeason = seasons.find(s => s.season_number === state.season + 1);
      if (!nextSeason) {
        window.MovieboxApp?.showToast?.('Reached final available episode');
        return;
      }
      state.season = nextSeason.season_number;
      state.episode = 1;
      const sel = document.getElementById('player-season-select');
      if (sel) sel.value = String(state.season);
    } else {
      state.episode = next;
    }
    updateEpisodeHeader();
    loadSeasonEpisodes(state.season);
    applyIframeSource();
    persistProgress();
    syncUrl();
  }

  function renderRelated(details) {
    const castEl = document.getElementById('player-cast');
    const simEl = document.getElementById('player-similar');
    const IMG = window.MovieboxApp.TMDB_IMG;
    const FALLBACK = window.MovieboxApp.FALLBACK_POSTER;

    if (castEl) {
      const cast = (details.credits?.cast || []).slice(0, 10);
      castEl.innerHTML = cast.length
        ? cast.map(c => `<span class="player-cast-pill">${c.name}${c.character ? ` <em>as ${c.character}</em>` : ''}</span>`).join('')
        : '<span class="player-cast-empty">Cast unavailable</span>';
    }

    if (simEl) {
      const similar = (details.similar?.results || []).slice(0, 10);
      simEl.innerHTML = similar.map(item => {
        const title = item.title || item.name || 'Untitled';
        const poster = item.poster_path ? `${IMG}/w342${item.poster_path}` : FALLBACK;
        const year = (item.release_date || item.first_air_date || '').slice(0, 4);
        return `
          <button type="button" class="sim-card" data-sim-id="${item.id}">
            <img src="${poster}" alt="${title}" loading="lazy" />
            <span>${title}</span>
            <small>${year || state.type.toUpperCase()}</small>
          </button>`;
      }).join('');

      simEl.querySelectorAll('[data-sim-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          open({ type: state.type, id: Number(btn.dataset.simId), season: 1, episode: 1 });
        });
      });
    }
  }

  async function open({ type = 'movie', id, season = 1, episode = 1, serverId } = {}) {
    if (!id) return;
    const view = document.getElementById('player-view');
    if (!view) return;

    state.active = true;
    state.type = type;
    state.id = Number(id);
    state.season = Number(season) || 1;
    state.episode = Number(episode) || 1;
    state.serverId = serverId || getDefaultServer();
    state.episodesOpen = type === 'tv';

    view.hidden = false;
    document.body.classList.add('is-playing');
    window.MovieboxApp?.closeModal?.();
    window.scrollTo({ top: 0, behavior: 'instant' });

    renderServers();
    updateEpisodeHeader();
    applyIframeSource();
    syncUrl();

    const titleEl = document.getElementById('player-title');
    const metaEl = document.getElementById('player-meta');
    const overviewEl = document.getElementById('player-overview');
    if (titleEl) titleEl.textContent = 'Loading title…';
    if (metaEl) metaEl.textContent = '';
    if (overviewEl) overviewEl.textContent = '';

    try {
      const d = await window.MovieboxApp.tmdbFetch(`/${type}/${id}`, { append_to_response: 'credits,similar' });
      state.details = d;
      const title = d.title || d.name || 'Untitled';
      const year = (d.release_date || d.first_air_date || '').slice(0, 4);
      const runtime = d.runtime ? `${d.runtime} min` : (d.number_of_seasons ? `${d.number_of_seasons} seasons` : '');
      const score = d.vote_average ? `★ ${Number(d.vote_average).toFixed(1)}` : '';

      if (titleEl) titleEl.textContent = title;
      if (metaEl) metaEl.textContent = [year, runtime, score, type.toUpperCase()].filter(Boolean).join(' · ');
      if (overviewEl) overviewEl.textContent = d.overview || 'No overview available.';

      const wlBtn = document.getElementById('player-wl-btn');
      if (wlBtn) {
        const saved = window.MovieboxApp.isInWatchlist(type, id);
        wlBtn.textContent = saved ? 'In Watchlist' : 'Save';
      }

      if (type === 'tv') {
        const seasons = (d.seasons || []).filter(s => s.season_number > 0);
        const sel = document.getElementById('player-season-select');
        const epPanel = document.getElementById('player-episodes-panel');
        if (sel && seasons.length) {
          sel.innerHTML = seasons.map(s => `<option value="${s.season_number}" ${s.season_number === state.season ? 'selected' : ''}>Season ${s.season_number} (${s.episode_count} ep)</option>`).join('');
        }
        if (epPanel) epPanel.hidden = !state.episodesOpen;
        loadSeasonEpisodes(state.season);
      }

      renderRelated(d);
      persistProgress();
    } catch {
      if (titleEl) titleEl.textContent = `Title #${id}`;
      if (overviewEl) overviewEl.textContent = 'Metadata could not be loaded, but playback is still active.';
    }
  }

  function close() {
    const view = document.getElementById('player-view');
    const iframe = document.getElementById('player-iframe');
    if (iframe) iframe.src = 'about:blank';
    if (view) view.hidden = true;
    state.active = false;
    state.theater = false;
    document.body.classList.remove('is-playing', 'is-theater');
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    clearUrlParam();
  }

  function toggleTheater() {
    state.theater = !state.theater;
    document.body.classList.toggle('is-theater', state.theater);
    const btn = document.getElementById('player-theater-btn');
    if (btn) btn.setAttribute('aria-pressed', String(state.theater));
  }

  function toggleFullscreen() {
    const stage = document.getElementById('player-stage');
    if (!stage) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      stage.requestFullscreen?.().catch(() => {});
    }
  }

  function init() {
    document.getElementById('player-back-btn')?.addEventListener('click', close);
    document.getElementById('player-theater-btn')?.addEventListener('click', toggleTheater);
    document.getElementById('player-fullscreen-btn')?.addEventListener('click', toggleFullscreen);
    document.getElementById('player-prev-ep')?.addEventListener('click', () => stepEpisode(-1));
    document.getElementById('player-next-ep')?.addEventListener('click', () => stepEpisode(1));

    document.getElementById('player-shield-btn')?.addEventListener('click', () => {
      state.shieldOn = !state.shieldOn;
      applyIframeSource();
      window.MovieboxApp?.showToast?.(
        state.shieldOn ? 'Strict Sandbox enabled' : 'Sandbox disabled (recommended for playback)'
      );
    });

    document.getElementById('player-reload-btn')?.addEventListener('click', () => {
      applyIframeSource();
      window.MovieboxApp?.showToast?.('Reloading stream');
    });

    document.getElementById('player-set-default')?.addEventListener('click', () => {
      setDefaultServer(state.serverId);
    });

    document.getElementById('player-episodes-toggle')?.addEventListener('click', () => {
      state.episodesOpen = !state.episodesOpen;
      const panel = document.getElementById('player-episodes-panel');
      if (panel) panel.hidden = !state.episodesOpen;
    });

    document.getElementById('player-season-select')?.addEventListener('change', e => {
      state.season = Number(e.target.value) || 1;
      state.episode = 1;
      updateEpisodeHeader();
      loadSeasonEpisodes(state.season);
      applyIframeSource();
      persistProgress();
      syncUrl();
    });

    document.getElementById('player-wl-btn')?.addEventListener('click', e => {
      if (!state.details) return;
      const d = state.details;
      const title = d.title || d.name || 'Untitled';
      const year = (d.release_date || d.first_air_date || '').slice(0, 4);
      const added = window.MovieboxApp.toggleWatchlist({
        id: Number(state.id),
        type: state.type,
        title,
        year,
        poster: d.poster_path
      });
      e.currentTarget.textContent = added ? 'In Watchlist' : 'Save';
    });

    document.getElementById('player-share-btn')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(location.href);
      window.MovieboxApp?.showToast?.('Player link copied');
    });

    document.addEventListener('keydown', e => {
      if (!state.active) return;
      if (e.target.matches('input, textarea, select')) return;
      const k = e.key.toLowerCase();
      if (k === 'f') { e.preventDefault(); toggleFullscreen(); }
      else if (k === 't') { e.preventDefault(); toggleTheater(); }
      else if (k === 'n' && state.type === 'tv') { e.preventDefault(); stepEpisode(1); }
      else if (k === 'p' && state.type === 'tv') { e.preventDefault(); stepEpisode(-1); }
      else if (k === 'e' && state.type === 'tv') {
        e.preventDefault();
        document.getElementById('player-episodes-toggle')?.click();
      } else if (e.key === 'Escape' && state.theater) {
        toggleTheater();
      }
    });

    renderContinueWatching();

    const watchParam = new URLSearchParams(location.search).get('watch');
    if (watchParam) {
      const [type, id, s, e] = watchParam.split(':');
      if ((type === 'movie' || type === 'tv') && id) {
        open({ type, id: Number(id), season: Number(s) || 1, episode: Number(e) || 1 });
      }
    }
  }

  window.MovieboxPlayer = {
    init,
    open,
    close,
    renderContinueWatching
  };
})();

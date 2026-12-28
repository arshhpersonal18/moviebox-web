(() => {
  'use strict';

  // Performance Mode: one switch for heavy motion across every Moviebox page.
  // Defaults to the OS reduced-motion preference until the visitor chooses.
  const KEY = 'mb_perf';
  const root = document.documentElement;
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');

  function read() {
    try { return localStorage.getItem(KEY); } catch { return null; }
  }

  function syncButtons(on) {
    document.querySelectorAll('#perf-toggle').forEach(btn => {
      btn.setAttribute('aria-pressed', String(on));
      btn.title = on ? 'Performance Mode on: fewer effects' : 'Performance Mode off: full effects';
      if (btn.dataset.perfLabel) btn.textContent = `${btn.dataset.perfLabel}: ${on ? 'On' : 'Off'}`;
      if (btn.classList.contains('icon-btn') || btn.classList.contains('wb-icon-btn')) {
        btn.setAttribute('aria-label', on ? 'Performance Mode on, turn off reduced effects' : 'Performance Mode off, turn on reduced effects');
      }
    });
  }

  function apply(on) {
    root.dataset.perf = on ? 'on' : 'off';
    syncButtons(on);
    document.dispatchEvent(new CustomEvent('moviebox:perf', { detail: { on } }));
  }

  function toggle() {
    const next = root.dataset.perf !== 'on';
    try { localStorage.setItem(KEY, next ? 'on' : 'off'); } catch {}
    apply(next);
    window.MovieboxApp?.showToast?.(next ? 'Performance Mode on: fewer effects' : 'Performance Mode off: full effects');
  }

  function makeButton(label) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'perf-toggle';
    btn.dataset.perfLabel = label;
    btn.addEventListener('click', toggle);
    return btn;
  }

  function injectButton(on) {
    if (document.getElementById('perf-toggle')) return;

    const toolsMenu = document.getElementById('tools-menu');
    if (toolsMenu) {
      const btn = makeButton('Performance Mode (fewer effects)');
      btn.className = 'tools-item';
      btn.setAttribute('role', 'menuitem');
      const sep = toolsMenu.querySelector('.tools-sep');
      if (sep) toolsMenu.insertBefore(btn, sep);
      else toolsMenu.appendChild(btn);
      return;
    }

    const wbTheme = document.getElementById('wb-theme-btn');
    if (wbTheme) {
      const btn = makeButton('');
      btn.className = 'wb-icon-btn';
      btn.textContent = 'FX';
      wbTheme.before(btn);
      return;
    }

    const theme = document.getElementById('theme-toggle');
    if (theme) {
      const btn = makeButton('');
      btn.className = 'icon-btn';
      btn.textContent = 'FX';
      theme.before(btn);
    }
  }

  const initialState = (stored => (stored === null ? mq.matches : stored === 'on'))(read());
  apply(initialState);

  function injectAndSync() {
    injectButton(initialState);
    syncButtons(root.dataset.perf === 'on');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectAndSync, { once: true });
  } else {
    injectAndSync();
  }

  mq.addEventListener?.('change', e => {
    if (read() === null) apply(e.matches);
  });

  window.MovieboxPrefs = {
    performanceOn: () => root.dataset.perf === 'on',
    togglePerformance: toggle
  };
})();

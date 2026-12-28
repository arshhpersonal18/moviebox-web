(() => {
  'use strict';

  // Offline quick-help: answers come from the site's own FAQ and policy copy.
  // No network requests, no storage; keyword matching runs in this page.
  const TOPICS = [
    {
      id: 'server',
      chip: 'A source will not play',
      keys: ['server', 'source', 'buffer', 'play', 'loading', 'stuck', 'embed', 'vidlink', 'stream', 'error', 'black'],
      answer: 'Moviebox switches between 12 third-party embed sources. If one buffers or fails, open the source switcher in the player and pick another; your place is kept. Moviebox does not host video files, so a title that fails on every source is usually unavailable upstream.'
    },
    {
      id: 'install',
      chip: 'How do I install it?',
      keys: ['install', 'download', 'apk', 'android', 'windows', 'exe', 'pc', 'size', 'setup', 'update', 'version', 'checksum'],
      answer: 'Android 8.0+: download the APK (about 11 MB) from the Download page, allow installs from your browser or file manager, then open it. Windows 10/11: download the .exe from the Windows section. The web player needs no install and no account.'
    },
    {
      id: 'storage',
      chip: 'What is stored on my device?',
      keys: ['store', 'storage', 'data', 'privacy', 'cookie', 'local', 'history', 'watchlist', 'track', 'clear', 'delete', 'remember'],
      answer: 'No account and no email. Theme, watchlist, recent searches, continue-watching progress, default server and your consent choice stay in this browser\u2019s localStorage. Choosing "Essential Only" in Cookie Preferences stops new watchlist, recent and progress writes. Clear everything from cookies.html or the Privacy page.'
    },
    {
      id: 'limits',
      chip: 'Cast, offline or subtitles?',
      keys: ['cast', 'chromecast', 'tv', 'offline', 'subtitle', 'captions', 'audio', 'picture', 'pip', 'track', 'download video', 'dub'],
      answer: 'Not supported: offline video downloads and Chromecast / Android TV. Subtitles and audio tracks only exist when the chosen source provides them. Picture-in-Picture is browser-dependent on the web and not supported in the Windows and Android apps.'
    },
    {
      id: 'free',
      chip: 'Is Moviebox free?',
      keys: ['free', 'price', 'cost', 'pay', 'account', 'sign', 'login', 'tmdb', 'legal', 'dmca', 'copyright', 'open source'],
      answer: 'Moviebox is free and open source. It does not host or stream media itself: metadata and posters come from TMDB (not endorsed or certified by TMDB) and playback loads from the third-party embed source you select. Terms and DMCA details are on legal.html.'
    }
  ];

  const FALLBACK = 'I only cover a few Moviebox topics. Try one of the buttons below, or open the full FAQ on the home page.';

  function match(question) {
    const q = question.toLowerCase();
    let best = null;
    let bestScore = 0;
    for (const topic of TOPICS) {
      let score = 0;
      for (const k of topic.keys) {
        if (q.includes(k)) score += k.length > 4 ? 2 : 1;
      }
      if (score > bestScore) { best = topic; bestScore = score; }
    }
    return best;
  }

  function build() {
    if (document.querySelector('[data-mb-help]')) return;
    const wrap = document.createElement('div');
    wrap.className = 'mb-help';
    wrap.dataset.mbHelp = '';
    wrap.innerHTML = `
      <section class="mb-help__panel" id="mb-help-panel" role="dialog" aria-modal="false" aria-labelledby="mb-help-title" hidden>
        <div class="mb-help__head">
          <h2 id="mb-help-title">Moviebox quick help</h2>
          <button type="button" class="mb-help__close" aria-label="Close help">\u2715</button>
        </div>
        <p class="mb-help__note">Short answers from this site\u2019s FAQ. Matching runs in this page and nothing is sent anywhere.</p>
        <form class="mb-help__form" role="search">
          <label class="sr-only" for="mb-help-q">Ask a question about Moviebox</label>
          <input id="mb-help-q" name="q" type="search" autocomplete="off" placeholder="Ask about servers, install, storage\u2026" />
          <button type="submit">Ask</button>
        </form>
        <div class="mb-help__chips" role="group" aria-label="Common questions">
          ${TOPICS.map(t => `<button type="button" class="mb-help__chip" data-topic="${t.id}">${t.chip}</button>`).join('')}
        </div>
        <p class="mb-help__answer" id="mb-help-answer" role="status" aria-live="polite"></p>
        <p class="mb-help__links"><a href="download.html">Download guide</a> \u00b7 <a href="index.html#faq">Full FAQ</a> \u00b7 <a href="cookies.html">What is stored</a></p>
      </section>
      <button type="button" class="mb-help__launcher" aria-expanded="false" aria-controls="mb-help-panel"><span class="mb-help__mark" aria-hidden="true">?</span> Help</button>`;
    document.body.appendChild(wrap);

    const panel = wrap.querySelector('.mb-help__panel');
    const launcher = wrap.querySelector('.mb-help__launcher');
    const input = wrap.querySelector('#mb-help-q');
    const answer = wrap.querySelector('#mb-help-answer');

    const setOpen = open => {
      panel.hidden = !open;
      launcher.setAttribute('aria-expanded', String(open));
      if (open) input.focus();
    };

    function respond(text) {
      const topic = match(text);
      answer.textContent = topic ? topic.answer : FALLBACK;
      if (topic && input.value.trim()) input.value = '';
    }

    launcher.addEventListener('click', () => setOpen(panel.hidden));
    wrap.querySelector('.mb-help__close').addEventListener('click', () => { setOpen(false); launcher.focus(); });
    wrap.querySelector('.mb-help__form').addEventListener('submit', e => {
      e.preventDefault();
      const q = input.value.trim();
      if (!q) { input.focus(); return; }
      respond(q);
    });
    wrap.querySelectorAll('.mb-help__chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const topic = TOPICS.find(t => t.id === btn.dataset.topic);
        if (topic) answer.textContent = topic.answer;
      });
    });
    wrap.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !panel.hidden) { setOpen(false); launcher.focus(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build, { once: true });
  else build();
})();

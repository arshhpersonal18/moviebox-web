(() => {
  'use strict';

  const KEYS = {
    bannerDismissed: 'mb_banner_v1_dismissed',
    cookieConsent: 'mb_cookie_consent_v1',
    watchlist: 'mb_watchlist',
    recent: 'mb_recent',
    continueWatching: 'mb_continue_v1',
    defaultServer: 'mb_default_server'
  };

  function getConsent() {
    try {
      const raw = localStorage.getItem(KEYS.cookieConsent);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  const OPTIONAL_KEYS = [KEYS.watchlist, KEYS.recent, KEYS.continueWatching, KEYS.defaultServer, 'mb_recent_searches'];

  function clearOptionalStorage() {
    try { OPTIONAL_KEYS.forEach(k => localStorage.removeItem(k)); } catch {}
    window.MovieboxApp?.renderWatchlist?.();
    window.MovieboxApp?.renderRecent?.();
    window.MovieboxPlayer?.renderContinueWatching?.();
  }

  function saveConsent(prefs) {
    const payload = {
      essential: true,
      preferences: Boolean(prefs.preferences),
      updatedAt: new Date().toISOString()
    };
    try {
      localStorage.setItem(KEYS.cookieConsent, JSON.stringify(payload));
    } catch {}
    // Turning preferences off removes what was already saved, so the choice matches behavior.
    if (!payload.preferences) clearOptionalStorage();
    hideCookieBanner();
    window.MovieboxApp?.showToast?.(
      payload.preferences ? 'Preferences saved (all local storage enabled)' : 'Essential-only storage enabled: saved watchlist, recents and progress cleared'
    );
  }

  function canStorePreferences() {
    const c = getConsent();
    return c === null ? true : Boolean(c.preferences);
  }

  function hideCookieBanner() {
    const bar = document.getElementById('cookie-banner');
    if (!bar) return;
    bar.classList.add('is-hidden');
    setTimeout(() => { bar.hidden = true; }, 220);
  }

  function showCookieBanner() {
    const bar = document.getElementById('cookie-banner');
    if (!bar) return;
    bar.hidden = false;
    requestAnimationFrame(() => bar.classList.remove('is-hidden'));
  }

  function clearAllLocalData() {
    try {
      Object.values(KEYS).forEach(k => localStorage.removeItem(k));
      localStorage.removeItem('mb_theme');
    } catch {}
    window.MovieboxApp?.renderWatchlist?.();
    window.MovieboxApp?.renderRecent?.();
    window.MovieboxPlayer?.renderContinueWatching?.();
    window.MovieboxApp?.showToast?.('All local data cleared');
    showCookieBanner();
  }

  const LEGAL_DOCS = {
    dmca: () => `
      <div class="legal-doc">
        <h2 id="modal-title" class="serif">DMCA Policy &amp; Takedown Notice</h2>
        <p>Moviebox operates strictly as a metadata index and client-side embed aggregator. Moviebox does <strong>not</strong> host, upload, store, transcode, or distribute any video, audio, or subtitle files on any server.</p>
        <div class="legal-doc__box">
          <h3>How Content Works</h3>
          <ul>
            <li>All film and series metadata, posters, and cast lists are retrieved directly from the public <strong>TMDB API</strong>.</li>
            <li>Video playback is rendered via publicly accessible third-party embed providers selected by the user.</li>
            <li>Moviebox has no control over, and accepts no responsibility for, the content hosted on external third-party embed domains.</li>
          </ul>
        </div>
        <div class="legal-doc__box">
          <h3>Filing a DMCA Takedown Request</h3>
          <p>Because Moviebox does not host media files, takedown notices for specific video streams must be directed to the respective third-party embed host. To request removal of a specific TMDB reference or report an issue with this web client, include:</p>
          <ol>
            <li>Identification of the copyrighted work claimed to have been infringed.</li>
            <li>The exact TMDB ID or URL on Moviebox you are requesting to be reviewed.</li>
            <li>Your contact information (name, organization, email) and a good-faith statement under penalty of perjury.</li>
          </ol>
          <div class="legal-doc__actions">
            <button type="button" class="btn btn--ghost btn--small" id="copy-dmca-template">Copy DMCA Notice Template</button>
            <a class="btn btn--primary btn--small" href="dmca.html">Open full DMCA page →</a>
          </div>
        </div>
      </div>`,

    privacy: () => `
      <div class="legal-doc">
        <h2 id="modal-title" class="serif">Privacy Policy</h2>
        <p>Moviebox requires <strong>no sign-in, no account, and no email</strong>. Your browsing and watching activity never leaves your device.</p>
        <div class="legal-doc__box">
          <h3>What Stays Locally on Your Device</h3>
          <ul>
            <li><code>mb_watchlist</code> · Titles you save to your Watchlist.</li>
            <li><code>mb_continue_v1</code> · Your last-watched movies, TV seasons, and episodes.</li>
            <li><code>mb_default_server</code> · Your preferred embed server.</li>
            <li><code>mb_cookie_consent_v1</code> &amp; <code>mb_theme</code> · Your consent and display preferences.</li>
          </ul>
        </div>
        <div class="legal-doc__box">
          <h3>Third-Party Connections</h3>
          <p>When you browse or stream, your browser requests catalogue data and posters through Moviebox's serverless proxy, which forwards metadata lookups to <strong>TMDB</strong> and loads artwork from <strong>image.tmdb.org</strong>. Playback loads from whichever third-party embed provider you select in the player. Those external providers are governed by their own privacy policies.</p>
          <div class="legal-doc__actions">
            <button type="button" class="btn btn--primary btn--small" id="legal-clear-data">Clear All Local Data</button>
            <a class="btn btn--ghost btn--small" href="privacy.html">Open full Privacy Policy →</a>
          </div>
        </div>
      </div>`,

    terms: () => `
      <div class="legal-doc">
        <h2 id="modal-title" class="serif">Terms of Service</h2>
        <p>By using the Moviebox Web Player, you agree to the following terms:</p>
        <div class="legal-doc__box">
          <ul>
            <li><strong>No Hosting:</strong> Moviebox is an open-source interface and does not host or stream copyrighted media from its own infrastructure.</li>
            <li><strong>User Responsibility:</strong> You are solely responsible for ensuring that your use of third-party embed sources complies with the laws of your jurisdiction.</li>
            <li><strong>As-Is Software:</strong> Moviebox is provided free of charge without warranties of availability or uptime for external embed servers.</li>
            <li><strong>TMDB Attribution:</strong> This product uses the TMDB API but is not endorsed or certified by TMDB.</li>
          </ul>
        </div>
        <div class="legal-doc__actions">
          <a class="btn btn--ghost btn--small" href="terms.html">Open full Terms of Service →</a>
        </div>
      </div>`,

    cookies: () => {
      const current = getConsent();
      const prefChecked = current ? current.preferences : true;
      return `
        <div class="legal-doc">
          <h2 id="modal-title" class="serif">Cookie &amp; Storage Preferences</h2>
          <p>Moviebox uses browser <code>localStorage</code> instead of tracking cookies. Choose what you allow us to remember on this device:</p>
          <div class="cookie-pref">
            <div class="cookie-pref__row">
              <div>
                <strong>Essential Storage</strong>
                <p>Required for theme, cookie consent choice, and dismissed banners.</p>
              </div>
              <span class="cookie-badge">Always Active</span>
            </div>
            <label class="cookie-pref__row cookie-pref__toggle">
              <div>
                <strong>Preferences &amp; Watch History</strong>
                <p>Saves your Watchlist, Continue Watching progress, and Default Server locally.</p>
              </div>
              <input type="checkbox" id="pref-storage-toggle" ${prefChecked ? 'checked' : ''} />
            </label>
          </div>
          <div class="legal-doc__actions">
            <button type="button" class="btn btn--primary btn--small" id="save-cookie-prefs">Save Preferences</button>
            <button type="button" class="btn btn--ghost btn--small" id="legal-clear-data">Clear All Data</button>
            <a class="btn btn--ghost btn--small" href="cookies.html">Open full Cookie &amp; Storage page →</a>
          </div>
        </div>`;
    }
  };

  function openLegalModal(type) {
    const renderer = LEGAL_DOCS[type];
    if (!renderer || !window.MovieboxApp?.openModal) return;
    window.MovieboxApp.openModal(renderer());

    document.getElementById('copy-dmca-template')?.addEventListener('click', () => {
      const tpl = [
        'DMCA TAKEDOWN NOTICE',
        '1. Copyrighted Work: [Title & Official URL]',
        '2. Reference on Moviebox: [URL / TMDB ID]',
        '3. Contact: [Name, Organization, Email]',
        '4. Statement: I have a good faith belief that use of the material is not authorized by the copyright owner, its agent, or the law.'
      ].join('\n');
      navigator.clipboard?.writeText(tpl);
      window.MovieboxApp?.showToast?.('DMCA template copied');
    });

    document.getElementById('legal-clear-data')?.addEventListener('click', () => {
      clearAllLocalData();
      window.MovieboxApp?.closeModal?.();
    });

    document.getElementById('save-cookie-prefs')?.addEventListener('click', () => {
      const checked = document.getElementById('pref-storage-toggle')?.checked ?? true;
      saveConsent({ preferences: checked });
      window.MovieboxApp?.closeModal?.();
    });
  }

  function init() {
    const topBanner = document.getElementById('top-banner');
    const dismissBtn = document.getElementById('top-banner-close');
    if (topBanner) {
      const dismissed = localStorage.getItem(KEYS.bannerDismissed) === '1';
      topBanner.hidden = dismissed;
      document.body.classList.toggle('has-banner', !dismissed);
      dismissBtn?.addEventListener('click', () => {
        topBanner.hidden = true;
        document.body.classList.remove('has-banner');
        try { localStorage.setItem(KEYS.bannerDismissed, '1'); } catch {}
      });
    }

    if (!getConsent()) {
      showCookieBanner();
    }

    document.getElementById('cookie-accept')?.addEventListener('click', () => saveConsent({ preferences: true }));
    document.getElementById('cookie-essential')?.addEventListener('click', () => saveConsent({ preferences: false }));
    document.getElementById('cookie-manage')?.addEventListener('click', () => openLegalModal('cookies'));

    document.addEventListener('click', e => {
      const trigger = e.target.closest('[data-legal]');
      if (!trigger) return;
      e.preventDefault();
      openLegalModal(trigger.dataset.legal);
    });
  }

  window.MovieboxCompliance = {
    init,
    openLegalModal,
    canStorePreferences,
    clearAllLocalData,
    clearOptionalStorage
  };
})();

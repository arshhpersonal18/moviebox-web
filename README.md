# Moviebox Website

Official site for Moviebox, a free and open-source cinema client for Android, Windows and the browser. Static HTML, CSS and JavaScript with no build step.

## Pages

- `index.html`: product overview, catalogue preview, search demo, feature list, download and checksum verifier, install guide, changelog, privacy and FAQ.
- `download.html`: platform cards for Windows, Android and the web with versions, sizes and SHA-256 checksums.
- `features.html`: side-by-side capability table and the live 12-source server matrix.
- `watch.html`: browser player backed by `js/servers.js`.
- `legal.html`: DMCA, privacy, terms and storage preferences.

## Facts used on the site

- Android 2.1.0: Kotlin and Jetpack Compose, minSdk 26, INTERNET permission only, 12 streaming sources, liquid-glass redesign, Discover & Anime, Library, and themes. The `app-release.apk` is 11.05 MB.
- Windows 2.1.0: Kotlin and Compose Multiplatform desktop client, 12 streaming sources in embedded Chromium (JCEF), bundled `Moviebox-Setup.exe` (~287 MB), and LibVLC playback requiring VLC 64-bit. Installs to `%LocalAppData%\Programs\Moviebox` and stores data in `%LOCALAPPDATA%\Moviebox\data\moviebox.db`.
- Web player: no install, 12 streaming sources, browser localStorage.
- Subtitles and audio tracks come from whichever third-party provider is selected. Picture-in-Picture is not implemented.

## Environment variables & Vercel

TMDB and GitHub release requests are proxied through Vercel serverless functions (`api/tmdb.js` and `api/release.js`) so no API keys are exposed in client-side code.

Add these environment variables in your Vercel project settings (and in a local `.env` when running `vercel dev`):

- `TMDB_API_KEY` (required): your TMDB API v3 key (or `TMDB_ACCESS_TOKEN` for v4 Bearer auth).
- `GITHUB_TOKEN` (optional): personal access token for higher rate limits on `/api/release`.

## Local development

Run with the Vercel CLI so `/api/tmdb` and `/api/release` work locally:

```bash
vercel dev
```

## Repositories

- Website: [arshhpersonal18/moviebox-web](https://github.com/arshhpersonal18/moviebox-web)
- Android app: [arshhpersonal18/moviebox-app](https://github.com/arshhpersonal18/moviebox-app)
- Windows client: [arshhpersonal18/moviebox-pc](https://github.com/arshhpersonal18/moviebox-pc)

## Author

Built by Arshit Gautam ([@arshhispro](https://www.instagram.com/arshhispro/), [arshit-gautam.de5.net](https://arshit-gautam.de5.net)).

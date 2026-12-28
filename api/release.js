'use strict';

const REPO = 'arshhpersonal18/moviebox-app';

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

module.exports = async function handler(req, res) {
  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'moviebox-website'
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  try {
    // One upstream refresh per cache window: releases power the download panel,
    // announcement version and download total; the repo record powers stars/forks.
    const [releasesRes, repoRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, { headers }),
      fetch(`https://api.github.com/repos/${REPO}`, { headers }).catch(() => null)
    ]);

    if (!releasesRes.ok) {
      const body = await releasesRes.text();
      res.statusCode = releasesRes.status;
      res.setHeader('Content-Type', releasesRes.headers.get('content-type') || 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      return res.end(body);
    }

    const releases = await releasesRes.json();
    const repo = repoRes && repoRes.ok ? await repoRes.json().catch(() => null) : null;
    const latest = Array.isArray(releases) ? releases[0] : null;

    if (!latest || !latest.tag_name) {
      return sendJson(res, 502, { error: 'No published release found' });
    }

    const downloads = (Array.isArray(releases) ? releases : [latest]).reduce((total, release) => {
      return total + (release.assets || []).reduce((sum, asset) => sum + (Number(asset.download_count) || 0), 0);
    }, 0);

    const payload = {
      ...latest,
      stars: repo ? Number(repo.stargazers_count) || 0 : null,
      forks: repo ? Number(repo.forks_count) || 0 : null,
      downloads,
      releaseCount: Array.isArray(releases) ? releases.length : 1,
      repoUrl: repo && repo.html_url ? repo.html_url : `https://github.com/${REPO}`
    };

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');
    res.end(JSON.stringify(payload));
  } catch {
    return sendJson(res, 502, { error: 'GitHub request failed' });
  }
};

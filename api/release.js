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
    const upstream = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers });
    const body = await upstream.text();
    res.statusCode = upstream.status;
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json; charset=utf-8');
    res.setHeader(
      'Cache-Control',
      upstream.ok ? 'public, s-maxage=600, stale-while-revalidate=3600' : 'no-store'
    );
    res.end(body);
  } catch {
    return sendJson(res, 502, { error: 'GitHub request failed' });
  }
};

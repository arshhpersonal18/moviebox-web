'use strict';

const TMDB_BASE = 'https://api.themoviedb.org/3';
const SAFE_PATH = /^\/[A-Za-z0-9_\-/]+$/;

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

  const query = req.query || {};
  const rawPath = Array.isArray(query.path) ? query.path[0] : query.path;
  if (typeof rawPath !== 'string' || !rawPath) {
    return sendJson(res, 400, { error: 'Missing TMDB path' });
  }

  const path = ('/' + rawPath.replace(/^\/+/, '')).replace(/\/+$/, '');
  if (!SAFE_PATH.test(path) || path.includes('..')) {
    return sendJson(res, 400, { error: 'Invalid TMDB path' });
  }

  const apiKey = process.env.TMDB_API_KEY;
  const accessToken = process.env.TMDB_ACCESS_TOKEN;
  if (!apiKey && !accessToken) {
    return sendJson(res, 500, { error: 'TMDB credentials are not configured on the server' });
  }

  const target = new URL(TMDB_BASE + path);
  for (const [key, value] of Object.entries(query)) {
    if (key === 'path' || key === 'api_key') continue;
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) target.searchParams.append(key, String(item));
    } else {
      target.searchParams.set(key, String(value));
    }
  }
  if (!target.searchParams.has('language')) target.searchParams.set('language', 'en-US');

  const headers = { Accept: 'application/json' };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  } else {
    target.searchParams.set('api_key', apiKey);
  }

  try {
    const upstream = await fetch(target, { headers });
    const body = await upstream.text();
    res.statusCode = upstream.status;
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json; charset=utf-8');
    res.setHeader(
      'Cache-Control',
      upstream.ok ? 'public, s-maxage=300, stale-while-revalidate=600' : 'no-store'
    );
    res.end(body);
  } catch {
    return sendJson(res, 502, { error: 'TMDB request failed' });
  }
};

(() => {
  'use strict';

  const SERVERS = [
    {
      id: 'vidlink',
      name: 'VidLink HD',
      badge: 'Fast · 4K',
      sandboxSafe: true,
      movie: id => `https://vidlink.pro/movie/${id}`,
      tv: (id, s, e) => `https://vidlink.pro/tv/${id}/${s}/${e}`
    },
    {
      id: 'vidsrc_to',
      name: 'VidSrc.to',
      badge: 'Multi-Sub',
      sandboxSafe: true,
      movie: id => `https://vidsrc.to/embed/movie/${id}`,
      tv: (id, s, e) => `https://vidsrc.to/embed/tv/${id}/${s}/${e}`
    },
    {
      id: 'vidrift',
      name: 'VidRift',
      badge: 'HD',
      sandboxSafe: true,
      movie: id => `https://embed.vidrift.net/embed/movie/${id}`,
      tv: (id, s, e) => `https://embed.vidrift.net/embed/tv/${id}/${s}/${e}`
    },
    {
      id: 'embedwave',
      name: 'EmbedWave',
      badge: 'HD',
      sandboxSafe: true,
      movie: id => `https://embedwave.cc/embed/movie/${id}`,
      tv: (id, s, e) => `https://embedwave.cc/embed/tv/${id}/${s}/${e}`
    },
    {
      id: 'vidsrc_pm',
      name: 'VidPrime',
      badge: 'Mirror',
      sandboxSafe: true,
      movie: id => `https://vidsrc.pm/embed/movie/${id}`,
      tv: (id, s, e) => `https://vidsrc.pm/embed/tv/${id}/${s}/${e}`
    },
    {
      id: 'vidsrc_xyz',
      name: 'VidSrc.xyz',
      badge: 'Stable',
      sandboxSafe: true,
      movie: id => `https://vidsrc.xyz/embed/movie/${id}`,
      tv: (id, s, e) => `https://vidsrc.xyz/embed/tv/${id}/${s}/${e}`
    },
    {
      id: 'vidapi',
      name: 'VidAPI',
      badge: 'Fast',
      sandboxSafe: true,
      movie: id => `https://vidapi.xyz/embed/movie/${id}`,
      tv: (id, s, e) => `https://vidapi.xyz/embed/tv/${id}/${s}/${e}`
    },
    {
      id: 'autoembed',
      name: 'AutoEmbed',
      badge: 'Multi-Src',
      sandboxSafe: true,
      movie: id => `https://player.autoembed.cc/embed/movie/${id}`,
      tv: (id, s, e) => `https://player.autoembed.cc/embed/tv/${id}/${s}/${e}`
    },
    {
      id: 'multiembed',
      name: 'MultiEmbed',
      badge: 'Backup',
      sandboxSafe: false,
      movie: id => `https://multiembed.mov/?video_id=${id}&tmdb=1`,
      tv: (id, s, e) => `https://multiembed.mov/?video_id=${id}&tmdb=1&s=${s}&e=${e}`
    },
    {
      id: 'twoembed',
      name: '2Embed',
      badge: 'Backup',
      sandboxSafe: false,
      movie: id => `https://www.2embed.cc/embed/${id}`,
      tv: (id, s, e) => `https://www.2embed.cc/embedtv/${id}&s=${s}&e=${e}`
    },
    {
      id: 'moviesapi',
      name: 'MoviesAPI',
      badge: 'Alt',
      sandboxSafe: true,
      movie: id => `https://moviesapi.club/movie/${id}`,
      tv: (id, s, e) => `https://moviesapi.club/tv/${id}-${s}-${e}`
    },
    {
      id: 'nontongo',
      name: 'Nontongo',
      badge: 'Alt',
      sandboxSafe: false,
      movie: id => `https://www.nontongo.win/embed/movie/${id}`,
      tv: (id, s, e) => `https://www.nontongo.win/embed/tv/${id}/${s}/${e}`
    }
  ];

  function byId(id) {
    return SERVERS.find(s => s.id === id) || SERVERS[0];
  }

  function buildUrl(serverId, type, tmdbId, season = 1, episode = 1) {
    const srv = byId(serverId);
    return type === 'tv' ? srv.tv(tmdbId, season, episode) : srv.movie(tmdbId);
  }

  window.MovieboxServers = { ALL: SERVERS, byId, buildUrl };
})();

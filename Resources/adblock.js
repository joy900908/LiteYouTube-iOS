(function () {
  if (window.__liteAdblockLoaded) return;
  window.__liteAdblockLoaded = true;

  var AD_KEYS = ['adPlacements', 'playerAds', 'adSlots', 'adBreakHeartbeatParams'];
  function strip(obj) {
    try {
      if (!obj || typeof obj !== 'object') return obj;
      AD_KEYS.forEach(function (k) { if (k in obj) { try { delete obj[k]; } catch (e) { obj[k] = undefined; } } });
      if (obj.playerResponse) strip(obj.playerResponse);
      if (obj.response) strip(obj.response);
    } catch (e) {}
    return obj;
  }

  var origParse = JSON.parse;
  JSON.parse = function () {
    var r = origParse.apply(this, arguments);
    return strip(r);
  };

  var origFetch = window.fetch;
  if (origFetch) {
    window.fetch = function () {
      return origFetch.apply(this, arguments).then(function (resp) {
        try {
          var url = (resp && resp.url) || '';
          if (/youtube\.com\/youtubei\/v1\/(player|next|browse)/.test(url)) {
            var origJson = resp.json.bind(resp);
            resp.json = function () { return origJson().then(strip); };
          }
        } catch (e) {}
        return resp;
      });
    };
  }

  try {
    var ipr = undefined;
    Object.defineProperty(window, 'ytInitialPlayerResponse', {
      configurable: true,
      get: function () { return ipr; },
      set: function (v) { ipr = strip(v); }
    });
  } catch (e) {}

  var CSS = [
    '.ytp-ad-overlay-container', '.ytp-ad-overlay-slot', '.ytp-ad-image-overlay',
    '.ytp-ad-module', '.ytp-ad-player-overlay', '.ytp-ad-text-overlay',
    '#player-ads', '#masthead-ad', 'ytd-ad-slot-renderer', 'ytd-in-feed-ad-layout-renderer',
    'ytd-banner-promo-renderer', 'ytd-promoted-sparkles-web-renderer',
    'ytm-promoted-sparkles-web-renderer', 'ytm-companion-ad-renderer',
    'ytm-promoted-video-renderer', 'ytm-display-ad-renderer',
    'ad-slot-renderer', 'ytm-ad-slot-renderer', 'ytm-in-feed-ad-layout-renderer',
    '.video-ads', '.ytp-ad-persistent-progress-bar-container'
  ].join(',') + ' { display: none !important; }';

  function injectCss() {
    if (document.getElementById('__lite_adblock_css')) return;
    var style = document.createElement('style');
    style.id = '__lite_adblock_css';
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  var SKIP_SELECTORS = [
    '.ytp-ad-skip-button', '.ytp-ad-skip-button-modern', '.ytp-skip-ad-button',
    '.ytp-ad-skip-button-container button', 'button.ytp-ad-skip-button-modern',
    '.ytp-ad-overlay-close-button'
  ];

  function skipAds() {
    try {
      var player = document.querySelector('#movie_player, .html5-video-player');
      var adShowing = player && (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting'));
      SKIP_SELECTORS.forEach(function (sel) {
        document.querySelectorAll(sel).forEach(function (el) {
          try { el.click(); } catch (e) {}
        });
      });
      if (adShowing) {
        var video = document.querySelector('video.html5-main-video, video');
        if (video) {
          video.muted = true;
          if (isFinite(video.duration) && video.duration > 0) video.currentTime = video.duration;
          video.playbackRate = 16;
          if (video.paused) video.play().catch(function () {});
        }
      } else {
        var v = document.querySelector('video.html5-main-video, video');
        if (v && v.playbackRate === 16) { v.playbackRate = 1; v.muted = false; }
      }
    } catch (e) {}
  }

  function start() {
    injectCss();
    skipAds();
    setInterval(skipAds, 400);
  }

  if (document.readyState === 'loading') {
    injectCss();
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();

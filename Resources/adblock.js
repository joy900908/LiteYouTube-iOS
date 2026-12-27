(function () {
  if (window.__liteAdblockLoaded) return;
  window.__liteAdblockLoaded = true;

  var AD_KEYS = [
    'adPlacements',
    'playerAds',
    'adSlots',
    'adBreakHeartbeatParams',
    'adBreakParams'
  ];

  function strip(obj, depth) {
    try {
      if (!obj || typeof obj !== 'object' || (depth || 0) > 6) return obj;
      var d = (depth || 0) + 1;
      for (var i = 0; i < AD_KEYS.length; i++) {
        var k = AD_KEYS[i];
        if (k in obj) {
          try { delete obj[k]; } catch (e) { obj[k] = undefined; }
        }
      }
      if (obj.playerResponse) strip(obj.playerResponse, d);
      if (obj.response) strip(obj.response, d);
      if (Array.isArray(obj)) {
        for (var j = 0; j < obj.length; j++) {
          if (obj[j] && typeof obj[j] === 'object') strip(obj[j], d);
        }
      }
    } catch (e) {}
    return obj;
  }

  // 1. Hook JSON.parse
  var origParse = JSON.parse;
  JSON.parse = function () {
    var r = origParse.apply(this, arguments);
    return strip(r, 0);
  };

  // 2. Hook fetch (json & text for YouTube API endpoints)
  var origFetch = window.fetch;
  if (origFetch) {
    window.fetch = function () {
      return origFetch.apply(this, arguments).then(function (resp) {
        try {
          var url = (resp && resp.url) || '';
          if (/youtube\.com\/youtubei\/v1\/(player|next|browse|reel)/.test(url)) {
            var origJson = resp.json.bind(resp);
            resp.json = function () { return origJson().then(function (d) { return strip(d, 0); }); };
          }
        } catch (e) {}
        return resp;
      });
    };
  }

  // 3. Hook ytInitialPlayerResponse & ytInitialData
  ['ytInitialPlayerResponse', 'ytInitialData'].forEach(function (prop) {
    try {
      var val = window[prop] ? strip(window[prop], 0) : undefined;
      Object.defineProperty(window, prop, {
        configurable: true,
        get: function () { return val; },
        set: function (v) { val = strip(v, 0); }
      });
    } catch (e) {}
  });

  // 4. Hide banner/feed/companion ads ONLY (keep skip button containers intact so clicks work)
  var CSS = [
    '.ytp-ad-overlay-container', '.ytp-ad-overlay-slot', '.ytp-ad-image-overlay',
    '.ytp-ad-text-overlay',
    '#player-ads', '#masthead-ad', 'ytd-ad-slot-renderer', 'ytd-in-feed-ad-layout-renderer',
    'ytd-banner-promo-renderer', 'ytd-promoted-sparkles-web-renderer',
    'ytm-promoted-sparkles-web-renderer', 'ytm-companion-ad-renderer',
    'ytm-promoted-video-renderer', 'ytm-display-ad-renderer',
    'ad-slot-renderer', 'ytm-ad-slot-renderer', 'ytm-in-feed-ad-layout-renderer',
    '.ytp-ad-persistent-progress-bar-container'
  ].join(',') + ' { display: none !important; }';

  function injectCss() {
    if (document.getElementById('__lite_adblock_css')) return;
    var style = document.createElement('style');
    style.id = '__lite_adblock_css';
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  var SKIP_SELECTORS = [
    '.ytp-skip-ad-button',
    '.ytp-ad-skip-button',
    '.ytp-ad-skip-button-modern',
    '.ytp-ad-skip-button-container button',
    '.ytp-ad-skip-button-slot button',
    'button.ytp-ad-skip-button-modern',
    '.ytp-ad-overlay-close-button',
    '[id^="skip-button"] button',
    '.ytm-skip-ad-button'
  ];

  var SKIP_TEXT_RE = /^(skip(\s+ad(s)?)?|건너뛰기|광고\s*건너뛰기)$/i;
  var wasAdShowing = false;
  var savedMuted = false;

  function triggerClick(el) {
    if (!el) return;
    try {
      var rect = el.getBoundingClientRect();
      var cx = rect.left + rect.width / 2;
      var cy = rect.top + rect.height / 2;
      ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach(function (type) {
        try {
          el.dispatchEvent(new MouseEvent(type, {
            bubbles: true, cancelable: true, view: window, clientX: cx, clientY: cy
          }));
        } catch (e) {}
      });
      el.click();
    } catch (e) {}
  }

  function clickSkipButtons() {
    var clicked = false;
    for (var i = 0; i < SKIP_SELECTORS.length; i++) {
      var els = document.querySelectorAll(SKIP_SELECTORS[i]);
      for (var j = 0; j < els.length; j++) {
        triggerClick(els[j]);
        clicked = true;
      }
    }
    // Fallback: find any visible button with Skip / 건너뛰기 text inside player
    var player = document.querySelector('#movie_player, .html5-video-player, ytm-player');
    if (player) {
      var buttons = player.querySelectorAll('button, [role="button"]');
      for (var k = 0; k < buttons.length; k++) {
        var txt = (buttons[k].textContent || '').trim();
        if (txt && SKIP_TEXT_RE.test(txt)) {
          triggerClick(buttons[k]);
          clicked = true;
        }
      }
    }
    return clicked;
  }

  function isAdActive() {
    var player = document.querySelector('#movie_player, .html5-video-player');
    if (player && (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting'))) {
      return true;
    }
    if (document.querySelector('.ytp-ad-player-overlay, .ytp-ad-player-overlay-layout, .ytp-ad-visit-advertiser-button, .ytp-ad-simple-ad-badge, .ytp-ad-duration-remaining')) {
      return true;
    }
    return false;
  }

  function skipAds() {
    try {
      var adShowing = isAdActive();
      clickSkipButtons();

      var video = document.querySelector('video.html5-main-video, #movie_player video, video');
      if (adShowing) {
        if (!wasAdShowing && video) {
          savedMuted = video.muted;
        }
        wasAdShowing = true;
        if (video) {
          video.muted = true;
          try {
            if (isFinite(video.duration) && video.duration > 0.2) {
              video.currentTime = video.duration - 0.05;
            }
          } catch (e) {}
          try {
            video.playbackRate = 16;
          } catch (e) {
            try { video.playbackRate = 8; } catch (e2) {}
          }
          if (video.paused) {
            video.play().catch(function () {});
          }
        }
      } else if (wasAdShowing) {
        wasAdShowing = false;
        if (video) {
          if (video.playbackRate > 2) {
            try { video.playbackRate = 1; } catch (e) {}
          }
          video.muted = savedMuted;
        }
      }
    } catch (e) {}
  }

  function start() {
    injectCss();
    skipAds();
    setInterval(skipAds, 200);

    try {
      var observer = new MutationObserver(function () {
        skipAds();
      });
      observer.observe(document.documentElement || document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class']
      });
    } catch (e) {}
  }

  if (document.readyState === 'loading') {
    injectCss();
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();

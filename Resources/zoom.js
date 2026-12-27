(function () {
  if (window.__liteZoomLoaded) return;
  window.__liteZoomLoaded = true;

  var pseudoFsActive = false;

  function isNativeFullScreenNow() {
    var v = getVideoEl();
    return !!(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      (v && v.webkitDisplayingFullscreen) ||
      (document.body && document.body.classList && document.body.classList.contains('ytm-fullscreen'))
    );
  }

  function isFullScreenNow() {
    return pseudoFsActive || isNativeFullScreenNow();
  }

  function getVideoEl() {
    return document.querySelector('video.html5-main-video') || document.querySelector('video');
  }

  function injectCss() {
    if (document.getElementById('__lite_ios_css')) return;
    var style = document.createElement('style');
    style.id = '__lite_ios_css';
    style.textContent =
      'button, a, .ytp-button { touch-action: manipulation !important; }' +
      'html.__lite_pseudo_fs, html.__lite_pseudo_fs body {' +
      '  overflow: hidden !important; height: 100vh !important; width: 100vw !important; background: #000 !important;' +
      '}' +
      'html.__lite_pseudo_fs #movie_player, html.__lite_pseudo_fs .html5-video-player {' +
      '  position: fixed !important; top: 0 !important; left: 0 !important;' +
      '  width: 100vw !important; height: 100vh !important; z-index: 2147483640 !important; background: #000 !important;' +
      '}' +
      'html.__lite_pseudo_fs video {' +
      '  width: 100vw !important; height: 100vh !important; left: 0 !important; top: 0 !important; object-fit: contain !important;' +
      '}';
    (document.head || document.documentElement).appendChild(style);
  }

  var toastTimer = null;
  function showToast(msg) {
    try {
      var el = document.getElementById('__lite_nav_toast');
      if (!el) {
        el = document.createElement('div');
        el.id = '__lite_nav_toast';
        el.style.cssText =
          'position:fixed;top:48px;left:50%;transform:translateX(-50%);z-index:2147483647;' +
          'background:rgba(15,23,42,0.88);color:#fff;padding:8px 18px;border-radius:20px;' +
          'font-size:14px;font-weight:700;pointer-events:none;transition:opacity 0.2s ease;';
        (document.body || document.documentElement).appendChild(el);
      }
      el.textContent = msg;
      el.style.opacity = '1';
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { el.style.opacity = '0'; }, 950);
    } catch (e) {}
  }

  // ---- Fullscreen Enter / Exit (iOS native webkitEnterFullscreen + pseudo fallback) ----
  function enterFullscreenNow() {
    try {
      var v = getVideoEl();
      if (v && typeof v.webkitEnterFullscreen === 'function') {
        v.webkitEnterFullscreen();
        return;
      }
      pseudoFsActive = true;
      document.documentElement.classList.add('__lite_pseudo_fs');
      syncFullscreenUi();
      revealFsExitBtn();
    } catch (e) {
      pseudoFsActive = true;
      document.documentElement.classList.add('__lite_pseudo_fs');
      syncFullscreenUi();
      revealFsExitBtn();
    }
  }

  function exitFullscreenNow() {
    try {
      pseudoFsActive = false;
      document.documentElement.classList.remove('__lite_pseudo_fs');
      var v = getVideoEl();
      if (v && typeof v.webkitExitFullscreen === 'function') {
        try { v.webkitExitFullscreen(); } catch (e) {}
      }
      if (document.exitFullscreen && document.fullscreenElement) {
        document.exitFullscreen().catch(function () {});
      }
      syncFullscreenUi();
      showToast('전체화면 종료');
    } catch (e) {}
  }

  // ---- 1-Finger Horizontal Swipe-to-Seek ----
  var seekState = null;
  var seekHudEl = null;

  function formatTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    sec = Math.floor(sec);
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = sec % 60;
    var ss = s < 10 ? '0' + s : '' + s;
    if (h > 0) return h + ':' + (m < 10 ? '0' + m : '' + m) + ':' + ss;
    return m + ':' + ss;
  }

  function showSeekHud(deltaSec, targetSec, durSec) {
    try {
      if (!seekHudEl) {
        seekHudEl = document.createElement('div');
        seekHudEl.id = '__lite_seek_hud';
        seekHudEl.style.cssText =
          'position:fixed;top:45%;left:50%;transform:translate(-50%,-50%);z-index:2147483647;' +
          'background:rgba(15,23,42,0.88);color:#fff;padding:12px 22px;border-radius:16px;' +
          'font-size:18px;font-weight:800;text-align:center;pointer-events:none;' +
          'border:1px solid rgba(255,255,255,0.2);transition:opacity 0.15s ease;opacity:0;';
        (document.body || document.documentElement).appendChild(seekHudEl);
      }
      var sign = deltaSec >= 0 ? '⏩ +' : '⏪ -';
      var absDelta = Math.abs(Math.round(deltaSec));
      var deltaStr = absDelta >= 60 ? formatTime(absDelta) : absDelta + '초';
      var timeLine = formatTime(targetSec) + (isFinite(durSec) && durSec > 0 ? ' / ' + formatTime(durSec) : '');
      seekHudEl.innerHTML =
        '<div style="font-size:20px;margin-bottom:3px;">' + sign + deltaStr + '</div>' +
        '<div style="font-size:13px;color:#cbd5e1;font-weight:600;">' + timeLine + '</div>';
      seekHudEl.style.display = 'block';
      seekHudEl.style.opacity = '1';
    } catch (e) {}
  }

  function hideSeekHud() {
    try {
      if (seekHudEl) {
        seekHudEl.style.opacity = '0';
        setTimeout(function () { if (seekHudEl && seekHudEl.style.opacity === '0') seekHudEl.style.display = 'none'; }, 180);
      }
    } catch (e) {}
  }

  function isTouchOnVideoArea(target) {
    if (isFullScreenNow()) return true;
    if (!target || !target.closest) return false;
    if (target.closest('#__lite_nav_wrap') || target.closest('#__lite_fs_exit_btn')) return false;
    return !!(
      target.closest('#movie_player') ||
      target.closest('.html5-video-player') ||
      target.closest('#player-container-id') ||
      target.tagName === 'VIDEO'
    );
  }

  window.addEventListener('touchstart', function (e) {
    try {
      syncFullscreenUi();
      if (isFullScreenNow()) revealFsExitBtn();
      if (e.touches && e.touches.length === 1) {
        var v = getVideoEl();
        if (v && isFinite(v.duration) && v.duration > 0 && isTouchOnVideoArea(e.target)) {
          var t = e.touches[0];
          seekState = {
            startX: t.clientX, startY: t.clientY,
            startTime: v.currentTime, duration: v.duration,
            active: false, cancelled: false, targetTime: v.currentTime
          };
        } else {
          seekState = null;
        }
      } else {
        seekState = null;
      }
    } catch (err) {}
  }, { passive: true, capture: true });

  window.addEventListener('touchmove', function (e) {
    try {
      if (seekState && !seekState.cancelled && e.touches && e.touches.length === 1) {
        var t = e.touches[0];
        var dx = t.clientX - seekState.startX;
        var dy = t.clientY - seekState.startY;
        if (!seekState.active) {
          if (Math.abs(dy) > 20 && Math.abs(dy) > Math.abs(dx)) { seekState.cancelled = true; return; }
          if (Math.abs(dx) > 22 && Math.abs(dx) > Math.abs(dy) * 1.4) { seekState.active = true; }
        }
        if (seekState.active) {
          if (e.cancelable) e.preventDefault();
          var target = Math.max(0, Math.min(seekState.duration - 0.5, seekState.startTime + dx * 0.35));
          seekState.targetTime = target;
          showSeekHud(target - seekState.startTime, target, seekState.duration);
        }
      }
    } catch (err) {}
  }, { passive: false, capture: true });

  window.addEventListener('touchend', function () {
    try {
      if (seekState) {
        if (seekState.active) {
          var v = getVideoEl();
          if (v && isFinite(seekState.targetTime)) v.currentTime = seekState.targetTime;
          hideSeekHud();
        }
        seekState = null;
      }
    } catch (err) {}
  }, { passive: true, capture: true });

  // ---- Floating Pill ([◀][▶][⛶]) & Fullscreen Exit Button ----
  var wrapEl = null;
  var fsExitBtnEl = null;
  var fsExitHideTimer = null;

  function revealFsExitBtn() {
    if (!isFullScreenNow() || !fsExitBtnEl) return;
    fsExitBtnEl.style.display = 'flex';
    fsExitBtnEl.style.opacity = '1';
    if (fsExitHideTimer) clearTimeout(fsExitHideTimer);
    fsExitHideTimer = setTimeout(function () {
      if (fsExitBtnEl) {
        fsExitBtnEl.style.opacity = '0';
        setTimeout(function () { if (fsExitBtnEl && fsExitBtnEl.style.opacity === '0') fsExitBtnEl.style.display = 'none'; }, 220);
      }
    }, 4500);
  }

  function syncFullscreenUi() {
    var fs = isFullScreenNow();
    if (wrapEl) {
      wrapEl.style.display = fs ? 'none' : 'flex';
      wrapEl.style.pointerEvents = fs ? 'none' : 'auto';
    }
    if (!fs && fsExitBtnEl) {
      fsExitBtnEl.style.display = 'none';
      fsExitBtnEl.style.opacity = '0';
    }
  }

  function injectControls() {
    if (document.getElementById('__lite_nav_wrap')) return;
    wrapEl = document.createElement('div');
    wrapEl.id = '__lite_nav_wrap';
    wrapEl.style.cssText =
      'position:fixed;bottom:18px;right:14px;z-index:2147483645;display:flex;align-items:center;gap:4px;' +
      'background:rgba(15,23,42,0.68);padding:5px 7px;border-radius:20px;backdrop-filter:blur(5px);';

    var btnStyle =
      'border:none;background:rgba(255,255,255,0.16);color:#fff;font-size:13px;font-weight:700;' +
      'min-width:30px;height:30px;padding:0 7px;border-radius:15px;cursor:pointer;display:flex;align-items:center;justify-content:center;touch-action:manipulation;';

    var bBack = document.createElement('button');
    bBack.textContent = '◀'; bBack.style.cssText = btnStyle;
    bBack.onclick = function (ev) { ev.stopPropagation(); history.back(); };

    var bFwd = document.createElement('button');
    bFwd.textContent = '▶'; bFwd.style.cssText = btnStyle;
    bFwd.onclick = function (ev) { ev.stopPropagation(); history.forward(); };

    var bFs = document.createElement('button');
    bFs.textContent = '⛶'; bFs.style.cssText = btnStyle;
    bFs.onclick = function (ev) { ev.stopPropagation(); enterFullscreenNow(); };

    wrapEl.appendChild(bBack); wrapEl.appendChild(bFwd); wrapEl.appendChild(bFs);
    (document.body || document.documentElement).appendChild(wrapEl);

    fsExitBtnEl = document.createElement('button');
    fsExitBtnEl.id = '__lite_fs_exit_btn';
    fsExitBtnEl.textContent = '✕ 축소';
    fsExitBtnEl.style.cssText =
      'position:fixed;top:48px;right:16px;z-index:2147483647;display:none;align-items:center;justify-content:center;' +
      'border:1px solid rgba(255,255,255,0.3);background:rgba(15,23,42,0.82);color:#fff;' +
      'font-size:14px;font-weight:700;padding:8px 16px;border-radius:20px;cursor:pointer;opacity:0;transition:opacity 0.2s ease;';
    fsExitBtnEl.onclick = function (ev) { ev.stopPropagation(); exitFullscreenNow(); };
    (document.body || document.documentElement).appendChild(fsExitBtnEl);

    document.addEventListener('fullscreenchange', syncFullscreenUi);
    document.addEventListener('webkitfullscreenchange', syncFullscreenUi);
    setInterval(syncFullscreenUi, 500);
    syncFullscreenUi();
  }

  function init() {
    injectCss();
    injectControls();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

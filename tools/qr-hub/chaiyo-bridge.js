/**
 * Chaiyo Workspace <-> QR-Hub (Branch Quick Links) Bridge
 * Syncs Light/Dark theme and Ctrl+K shortcut safely over postMessage.
 */
(function () {
  'use strict';

  const THEME_KEY = 'chaiyo_gemini_theme_v1';
  const isEmbedded = window.parent && window.parent !== window;

  function applySyncedTheme(isDark) {
    const dark = Boolean(isDark);
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('branch_theme', dark ? 'dark' : 'light');
    } catch (e) {}
  }

  function detectInitialTheme() {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('theme') === 'dark') return true;
      if (params.get('theme') === 'light') return false;
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch (e) {
      return false;
    }
  }

  window.addEventListener('message', function (event) {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.action === 'chaiyoThemeSync') {
      applySyncedTheme(data.isDark);
    }
  });

  window.addEventListener('keydown', function (e) {
    if (isEmbedded && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      window.parent.postMessage({ action: 'openCommandPalette' }, '*');
    }
  });

  function syncNow() {
    applySyncedTheme(detectInitialTheme());
    if (isEmbedded) {
      if (document.body) document.body.classList.add('embedded-in-chaiyo');
      window.parent.postMessage({ action: 'chaiyoChildReady', module: 'qrhub' }, '*');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      syncNow();
      setTimeout(syncNow, 120);
    });
  } else {
    syncNow();
    setTimeout(syncNow, 120);
  }
})();

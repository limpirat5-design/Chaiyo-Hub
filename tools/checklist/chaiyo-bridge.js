/**
 * Chaiyo Workspace <-> Checklist & Renamer Module Bridge
 * Handles real-time Light/Dark theme sync, cross-tool navigation, and keyboard shortcuts
 * safely over postMessage (works on both file:/// and http(s):// origins).
 */
(function () {
  'use strict';

  const THEME_KEY = 'chaiyo_gemini_theme_v1';
  const isEmbedded = window.parent && window.parent !== window;

  function applySyncedTheme(isDark) {
    document.documentElement.classList.toggle('dark', Boolean(isDark));
    if (document.body) {
      document.body.classList.toggle('chaiyo-dark', Boolean(isDark));
    }
  }

  // Detect initial theme immediately to avoid any flash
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

  function switchChecklistCat(catId) {
    if (!catId || !window.LOAN_CHECKLISTS || !window.LOAN_CHECKLISTS[catId]) return;
    if (typeof window.selectCategory === 'function') {
      window.selectCategory(catId);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  // Listen for theme & category updates from Chaiyo Workspace shell
  window.addEventListener('message', function (event) {
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.action === 'chaiyoThemeSync') {
      applySyncedTheme(Boolean(data.isDark));
    } else if (data.action === 'selectChecklistCategory' && data.categoryId) {
      switchChecklistCat(data.categoryId);
    }
  });

  // Forward Ctrl/Cmd+K quick search to Chaiyo Workspace when embedded
  window.addEventListener('keydown', function (e) {
    if (isEmbedded && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      window.parent.postMessage({ action: 'openCommandPalette' }, '*');
    }
  });

  document.addEventListener('DOMContentLoaded', function () {
    applySyncedTheme(detectInitialTheme());

    if (isEmbedded) {
      document.body.classList.add('embedded-in-chaiyo');

      // Intercept sidebar menu shortcuts inside Checklist so they jump smoothly
      // to Chaiyo Workspace's unified tabs instead of opening duplicate modals
      const routeMap = [
        { id: 'btnOpenDsrIirModal', viewId: 'iir' },
        { id: 'btnOpenDsrIirModalMenu', viewId: 'iir' },
        { id: 'btnOpenLandMarkerModal', viewId: 'land' },
        { id: 'btnOpenLandMarkerModalMenu', viewId: 'land' }
      ];

      routeMap.forEach(function (item) {
        const el = document.getElementById(item.id);
        if (!el) return;
        el.addEventListener(
          'click',
          function (ev) {
            ev.preventDefault();
            ev.stopImmediatePropagation();
            const overlay = document.getElementById('hamburgerMenuOverlay');
            if (overlay) overlay.classList.add('hidden');
            window.parent.postMessage({ action: 'switchWorkspaceView', viewId: item.viewId }, '*');
          },
          true
        );
      });

      // Notify Chaiyo Workspace shell that iframe is ready to receive theme & category state
      setTimeout(function () {
        try {
          const initialCat = new URLSearchParams(window.location.search).get('cat');
          if (initialCat) switchChecklistCat(initialCat);
        } catch (e) {}
        window.parent.postMessage({ action: 'chaiyoChildReady', module: 'checklist' }, '*');
      }, 220);
    }
  });
})();

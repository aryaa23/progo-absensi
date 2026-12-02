/* ui.js — tema dark/light, toast, bottom sheet, konfirmasi, skeleton, ikon, helper kecil */
(function (w) {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);

  const ICONS = {
    sun: '<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    refresh: '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.8-3.4L23 10M1 14l4.7 4.4A9 9 0 0 0 20.5 15"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
    backspace: '<path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"/><path d="M18 9l-6 6M12 9l6 6"/>'
  };
  function icon(n, c) {
    return '<svg class="' + (c || 'w-5 h-5') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[n] || '') + '</svg>';
  }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ---------- Tema ----------
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    API.store.set(APP_CONFIG.KEYS.THEME, t);
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = t === 'light' ? '#f3f5fb' : '#0a0f1f';
    document.querySelectorAll('.js-theme').forEach(function (b) { b.innerHTML = icon(t === 'light' ? 'moon' : 'sun'); });
  }
  function initTheme() { setTheme(API.store.get(APP_CONFIG.KEYS.THEME) === 'light' ? 'light' : 'dark'); }
  function toggleTheme() { setTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light'); }

  // ---------- Toast ----------
  function toast(msg, type, ms) {
    const root = $('#toast-root'); if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast t-' + (type || 'info');
    el.textContent = msg;
    root.appendChild(el);
    while (root.children.length > 3) root.removeChild(root.firstChild);
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 220); }, ms || 3200);
  }

  // ---------- Bottom sheet ----------
  let sheetEl = null;
  function closeSheet() {
    if (!sheetEl) return;
    const el = sheetEl; sheetEl = null;
    el.classList.add('out');
    document.body.classList.remove('no-scroll');
    setTimeout(function () { el.remove(); }, 190);
    if (el._onClose) el._onClose();
  }
  function sheet(o) {
    closeSheet();
    const wrap = document.createElement('div');
    wrap.className = 'sheet-back';
    wrap.innerHTML = '<div class="sheet" role="dialog"><div class="sheet-grip"></div>' +
      '<div class="flex items-center justify-between mb-3"><h3 class="font-bold text-lg">' + esc(o.title || '') + '</h3>' +
      '<button class="icon-btn" data-close aria-label="Tutup">' + icon('x') + '</button></div>' +
      '<div class="sheet-body">' + (o.html || '') + '</div></div>';
    wrap.addEventListener('click', function (e) { if (e.target === wrap || e.target.closest('[data-close]')) closeSheet(); });
    $('#sheet-root').appendChild(wrap);
    sheetEl = wrap;
    document.body.classList.add('no-scroll');
    if (o.onMount) o.onMount(wrap.querySelector('.sheet-body'), closeSheet);
    return { el: wrap, close: closeSheet };
  }
  function confirm(o) {
    return new Promise(function (resolve) {
      let done = false;
      const fin = function (v) { if (!done) { done = true; resolve(v); } };
      const s = sheet({
        title: o.title,
        html: '<p class="muted text-sm mb-4">' + esc(o.message || '') + '</p><div class="grid grid-cols-2 gap-3">' +
          '<button class="btn btn-ghost" data-no>' + esc(o.cancelText || 'Batal') + '</button>' +
          '<button class="btn ' + (o.okClass || 'btn-primary') + '" data-yes>' + esc(o.okText || 'Ya') + '</button></div>',
        onMount: function (b) {
          b.querySelector('[data-yes]').onclick = function () { fin(true); closeSheet(); };
          b.querySelector('[data-no]').onclick = function () { fin(false); closeSheet(); };
        }
      });
      s.el._onClose = function () { fin(false); };
    });
  }

  // ---------- Helper tampilan ----------
  function busy(btn, on, label) {
    if (!btn) return;
    if (on) {
      btn.dataset.orig = btn.innerHTML; btn.disabled = true;
      btn.innerHTML = '<span class="spinner sm"></span> ' + esc(label || 'Memproses…');
    } else {
      if (btn.dataset.orig !== undefined) btn.innerHTML = btn.dataset.orig;
      btn.disabled = false; delete btn.dataset.orig;
    }
  }
  function skeleton(n) {
    let h = '';
    for (let i = 0; i < (n || 3); i++) h += '<div class="skeleton" style="height:' + (i === 0 ? 96 : 64) + 'px;margin-bottom:12px"></div>';
    return h;
  }
  function errorBox(msg, id) {
    return '<div class="card p-5 text-center"><div class="t-bad font-semibold mb-1">Gagal memuat</div><div class="muted text-sm mb-3">' +
      esc(msg) + '</div><button id="' + id + '" class="btn btn-ghost">Coba Lagi</button></div>';
  }
  function empty(text) { return '<div class="muted text-sm text-center py-6">' + esc(text) + '</div>'; }

  async function copy(text) {
    try { if (navigator.clipboard && w.isSecureContext) { await navigator.clipboard.writeText(text); return true; } } catch (e) { /* fallback */ }
    try {
      const t = document.createElement('textarea');
      t.value = text; t.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(t); t.select();
      const ok = document.execCommand('copy'); t.remove(); return ok;
    } catch (e) { return false; }
  }

  function bindGlobal() {
    document.addEventListener('click', function (e) { if (e.target.closest('.js-theme')) toggleTheme(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });
  }

  w.UI = { icon, esc, initTheme, toggleTheme, toast, sheet, closeSheet, confirm, busy, skeleton, errorBox, empty, copy, bindGlobal };
})(window);

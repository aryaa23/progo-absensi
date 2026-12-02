/* app.js — boot, login PIN, auto-login, router tab, nav bawah */
(function (w) {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const AUTH_CODES = ['AUTH_FAILED', 'DEVICE_LOCKED', 'DEVICE_UNBOUND'];
  const SOFT_CODES = ['NETWORK', 'BAD_RESPONSE', 'BUSY', 'SERVER_ERROR'];
  const TABS = {
    absen: { label: 'Absen', icon: 'clock', mod: () => w.Absen },
    riwayat: { label: 'Riwayat', icon: 'calendar', mod: () => w.Riwayat },
    pengajuan: { label: 'Pengajuan', icon: 'file', mod: () => w.Pengajuan },
    admin: { label: 'Admin', icon: 'shield', mod: () => w.AdminView, admin: true }
  };
  const App = { state: null, notice: null, tab: null, cur: null };

  function screen(n) { ['boot', 'login', 'main'].forEach(function (x) { $('#screen-' + x).hidden = x !== n; }); }

  // ---------- Login PIN ----------
  const Login = {
    pin: '', busy: false,
    init() {
      $('#pin-pad').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map(function (k) {
        return k === '' ? '<span></span>' : '<button class="pin-key" data-k="' + k + '">' + (k === 'del' ? UI.icon('backspace', 'w-6 h-6') : k) + '</button>';
      }).join('');
      $('#pin-pad').addEventListener('click', function (e) { const b = e.target.closest('[data-k]'); if (b) Login.key(b.dataset.k); });
      document.addEventListener('keydown', function (e) {
        if ($('#screen-login').hidden) return;
        if (/^\d$/.test(e.key)) Login.key(e.key); else if (e.key === 'Backspace') Login.key('del');
      });
    },
    show(msg) { Login.pin = ''; Login.busy = false; screen('login'); Login.paint(); Login.msg(msg || '', 'bad'); },
    paint() { $('#pin-dots').innerHTML = [0, 1, 2, 3].map(function (i) { return '<span class="pin-dot' + (i < Login.pin.length ? ' on' : '') + '"></span>'; }).join(''); },
    msg(t, kind) { const m = $('#pin-msg'); m.textContent = t; m.className = 'text-sm mt-3 ' + (kind === 'bad' ? 't-bad' : 'muted'); },
    key(k) {
      if (Login.busy) return;
      if (k === 'del') Login.pin = Login.pin.slice(0, -1); else if (Login.pin.length < 4) Login.pin += k;
      Login.paint();
      if (Login.pin.length === 4) Login.submit(); else Login.msg('');
    },
    async submit() {
      Login.busy = true; Login.msg('Memeriksa PIN…');
      try {
        const r = await API.call('login', { pin: Login.pin, device_id: API.deviceId() });
        API.setPin(Login.pin); App.applyState(r.data); App.showMain(); UI.toast(r.message, 'ok');
      } catch (e) {
        const d = $('#pin-dots'); d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake');
        if (navigator.vibrate) navigator.vibrate(120);
        Login.pin = ''; Login.paint(); Login.msg(e.message, 'bad');
      } finally { Login.busy = false; }
    }
  };

  // ---------- State ----------
  App.applyState = function (d) {
    App.state = d;
    API.syncServer(d.server_now_ms);
    if (d.auto_closed_info) App.notice = d.auto_closed_info;
  };
  App.refreshState = async function () {
    const r = await API.authed('get_state', {}, { retry: true });
    App.applyState(r.data);
    return r.data;
  };
  App.resync = async function () {
    try { await App.refreshState(); if (App.tab === 'absen' && w.Absen) w.Absen.sync(); } catch (e) { /* abaikan */ }
  };

  // ---------- Tampilan utama & router ----------
  function stopView() {
    if (App.cur && App.cur.destroy) App.cur.destroy();
    App.cur = null; UI.closeSheet();
  }
  App.showMain = function () {
    const p = App.state.profil, admin = p.role === 'ADMIN';
    $('#hd-name').textContent = p.nama_lengkap;
    $('#hd-sub').textContent = p.divisi + ' · ' + (admin ? 'Admin' : 'Karyawan');
    $('#hd-av').textContent = p.nama_lengkap.charAt(0).toUpperCase();
    $('#bottom-nav').innerHTML = Object.keys(TABS).filter(function (k) { return !TABS[k].admin || admin; }).map(function (k) {
      return '<button class="nav-btn" data-tab="' + k + '">' + UI.icon(TABS[k].icon, 'w-6 h-6') + '<span>' + TABS[k].label + '</span></button>';
    }).join('');
    screen('main');
    App.go('absen');
  };
  App.go = function (tab) {
    if (!TABS[tab] || (TABS[tab].admin && App.state.profil.role !== 'ADMIN')) tab = 'absen';
    stopView(); App.tab = tab;
    document.querySelectorAll('.nav-btn').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
    const root = document.createElement('div');
    $('#view').replaceChildren(root);
    App.cur = TABS[tab].mod();
    App.cur.render(root);
    w.scrollTo(0, 0);
  };
  App.logout = async function () {
    const ok = await UI.confirm({ title: 'Keluar dari aplikasi?', message: 'Anda perlu memasukkan PIN lagi untuk masuk kembali.', okText: 'Keluar', okClass: 'btn-bad' });
    if (!ok) return;
    API.clearSession(); stopView(); App.state = null; App.notice = null; Login.show();
  };

  // ---------- Boot ----------
  App.restore = async function () {
    screen('boot');
    $('#boot-msg').textContent = 'Menyambungkan ke server…';
    $('#boot-retry').hidden = true; $('#boot-spin').hidden = false;
    try {
      await App.refreshState(); App.showMain();
    } catch (e) {
      if (AUTH_CODES.indexOf(e.code) >= 0) return; // ditangani event auth-lost
      if (SOFT_CODES.indexOf(e.code) >= 0) {
        $('#boot-msg').textContent = e.message; $('#boot-retry').hidden = false; $('#boot-spin').hidden = true;
      } else { API.clearSession(); Login.show(e.message); }
    }
  };
  App.boot = function () {
    UI.initTheme(); UI.bindGlobal(); Login.init();
    $('#btn-logout').innerHTML = UI.icon('logout');
    $('#app-ver').textContent = 'v' + APP_CONFIG.VERSION;
    $('#btn-logout').addEventListener('click', App.logout);
    $('#boot-retry').addEventListener('click', App.restore);
    $('#bottom-nav').addEventListener('click', function (e) { const b = e.target.closest('[data-tab]'); if (b) App.go(b.dataset.tab); });
    w.addEventListener('auth-lost', function (e) {
      API.clearSession(); App.state = null; stopView(); Login.show(e.detail && e.detail.message);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && App.state && App.tab === 'absen') App.resync();
    });
    if (API.getPin()) App.restore(); else Login.show();
  };

  w.App = App;
  document.addEventListener('DOMContentLoaded', App.boot);
})(window);

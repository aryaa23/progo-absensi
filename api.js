/* api.js — device id, sesi lokal, fetch wrapper GAS (text/plain), sinkron waktu server, GPS, format WIB */
(function (w) {
  'use strict';
  const C = w.APP_CONFIG;
  const AUTH_CODES = ['AUTH_FAILED', 'DEVICE_LOCKED', 'DEVICE_UNBOUND'];
  let offset = 0; // server_now_ms - Date.now()

  class ApiError extends Error {
    constructor(message, code, resp) {
      super(message);
      this.name = 'ApiError';
      this.code = code || 'ERROR';
      this.resp = resp || null;
    }
  }

  // ---------- localStorage aman ----------
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* abaikan */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* abaikan */ } }
  };

  function uuid() {
    if (w.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  }
  function deviceId() {
    let d = store.get(C.KEYS.DEVICE);
    if (!d) { d = uuid(); store.set(C.KEYS.DEVICE, d); }
    return d;
  }
  const getPin = () => store.get(C.KEYS.PIN) || '';
  const setPin = (p) => store.set(C.KEYS.PIN, p);
  const clearSession = () => store.del(C.KEYS.PIN);

  // ---------- waktu server ----------
  function syncServer(ms) { if (ms > 0) offset = ms - Date.now(); }
  const now = () => Date.now() + offset;

  // ---------- fetch ke GAS ----------
  async function post(action, payload, retry) {
    for (let attempt = 0; ; attempt++) {
      const ctrl = new AbortController();
      const timer = setTimeout(function () { ctrl.abort(); }, C.TIMEOUT_MS);
      try {
        const res = await fetch(C.GAS_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: action, payload: payload }),
          signal: ctrl.signal
        });
        const text = await res.text();
        try { return JSON.parse(text); } catch (e) {
          throw new ApiError('Respons server tidak valid. Pastikan Web App GAS di-deploy dengan akses "Anyone".', 'BAD_RESPONSE');
        }
      } catch (e) {
        if (e instanceof ApiError) throw e;
        if (retry && attempt < 1) continue;
        throw new ApiError(e.name === 'AbortError' ? 'Server lambat merespons. Coba lagi.' : 'Tidak ada koneksi ke server. Periksa internet Anda.', 'NETWORK');
      } finally { clearTimeout(timer); }
    }
  }

  async function call(action, payload, o) {
    const json = await post(action, payload || {}, o && o.retry);
    if (json && json.data && json.data.server_now_ms) syncServer(json.data.server_now_ms);
    if (!json || json.ok !== true) {
      throw new ApiError((json && json.message) || 'Terjadi kesalahan.', (json && json.code) || 'ERROR', json);
    }
    return json; // { ok, message, data }
  }

  /** Request terotentikasi: otomatis menyisipkan pin + device_id. */
  async function authed(action, extra, o) {
    const pin = getPin();
    if (!pin) throw new ApiError('Sesi berakhir. Silakan login.', 'NO_SESSION');
    try {
      return await call(action, Object.assign({ pin: pin, device_id: deviceId() }, extra || {}), o);
    } catch (e) {
      if (AUTH_CODES.indexOf(e.code) >= 0) w.dispatchEvent(new CustomEvent('auth-lost', { detail: e }));
      throw e;
    }
  }

  // ---------- GPS ----------
  function getPosition() {
    return new Promise(function (resolve, reject) {
      if (!navigator.geolocation) return reject(new ApiError('Browser tidak mendukung GPS.', 'GPS_UNSUPPORTED'));
      navigator.geolocation.getCurrentPosition(
        function (p) { resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }); },
        function (err) {
          const msg = {
            1: 'Izin lokasi ditolak. Aktifkan izin lokasi untuk situs ini di pengaturan browser.',
            2: 'Lokasi tidak tersedia. Aktifkan GPS HP Anda.',
            3: 'GPS terlalu lama merespons. Coba lagi di tempat terbuka.'
          }[err.code] || 'Gagal membaca lokasi.';
          reject(new ApiError(msg, 'GPS_' + err.code));
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
      );
    });
  }

  function haversine(lat1, lng1, lat2, lng2) {
    const R = 6371000, rad = (x) => x * Math.PI / 180;
    const dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  // ---------- format WIB (UTC+7, berbasis waktu server) ----------
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const p2 = (n) => (n < 10 ? '0' : '') + n;

  function wib(ms) {
    const d = new Date(ms + 7 * 3600000);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), hh: d.getUTCHours(), mm: d.getUTCMinutes(), ss: d.getUTCSeconds(), dow: d.getUTCDay() };
  }
  function todayWib() { const t = wib(now()); return t.y + '-' + p2(t.m) + '-' + p2(t.d); }
  function clockWib(ms) { const t = wib(ms); return p2(t.hh) + ':' + p2(t.mm) + ':' + p2(t.ss); }
  function dateLong(ms) { const t = wib(ms); return HARI[t.dow] + ', ' + t.d + ' ' + BULAN[t.m - 1] + ' ' + t.y; }
  function dateLabel(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    if (!m) return s || '-';
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return HARI[d.getUTCDay()].slice(0, 3) + ', ' + (+m[3]) + ' ' + BULAN[+m[2] - 1].slice(0, 3) + ' ' + m[1];
  }
  function monthShort(ym) { const m = /^(\d{4})-(\d{2})$/.exec(ym); return m ? BULAN[+m[2] - 1].slice(0, 3) + ' ' + m[1] : ym; }
  function monthLong(ym) { const m = /^(\d{4})-(\d{2})$/.exec(ym); return m ? BULAN[+m[2] - 1] + ' ' + m[1] : ym; }
  function monthList(n) {
    const t = wib(now());
    let y = t.y, m = t.m;
    const out = [];
    for (let i = 0; i < n; i++) {
      out.push({ value: y + '-' + p2(m), label: BULAN[m - 1] + ' ' + y });
      m--; if (m < 1) { m = 12; y--; }
    }
    return out;
  }
  function dur(sec) {
    sec = Math.max(0, Math.floor(sec));
    return p2(Math.floor(sec / 3600)) + ':' + p2(Math.floor(sec % 3600 / 60)) + ':' + p2(sec % 60);
  }
  function mmss(sec) { sec = Math.max(0, Math.floor(sec)); return p2(Math.floor(sec / 60)) + ':' + p2(sec % 60); }
  function minLabel(min) {
    min = Math.max(0, Math.round(Number(min) || 0));
    const h = Math.floor(min / 60), m = min % 60;
    return h > 0 ? h + 'j ' + m + 'm' : m + 'm';
  }
  const num = (x) => String(Math.round((Number(x) || 0) * 100) / 100);

  w.API = {
    ApiError, store, deviceId, getPin, setPin, clearSession, syncServer, now, call, authed,
    getPosition, haversine, todayWib, clockWib, dateLong, dateLabel, monthShort, monthLong, monthList, dur, mmss, minLabel, num
  };
})(window);

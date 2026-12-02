/* absen.js — Tab Absen: GPS pill, hero card + timer live (waktu server), tombol pintar Masuk/Pulang */
(function (w) {
  'use strict';
  const E = UI.esc;
  let root = null, timer = null, busy = false, gpsSeq = 0;
  let gps = { state: 'loading' }, selShift = '', note = '', lastResult = null;

  const $ = (s) => (root ? root.querySelector(s) : null);
  const S = () => App.state.sesi_aktif;
  const CFG = () => App.state.config;

  // ---------- GPS ----------
  function evalGps(p) {
    const c = CFG();
    const jarak = Math.round(API.haversine(p.lat, p.lng, c.lat_kantor, c.lng_kantor));
    const base = Object.assign({}, p, { jarak: jarak });
    if (p.accuracy > c.max_accuracy_meter) return Object.assign(base, { state: 'lowacc' });
    if (jarak > c.radius_meter) return Object.assign(base, { state: 'far' });
    return Object.assign(base, { state: 'ok' });
  }
  function gpsInfo() {
    const c = CFG();
    switch (gps.state) {
      case 'ok': return { cls: 'ok', title: 'Di area kantor', detail: gps.jarak + ' m dari titik kantor · akurasi ±' + Math.round(gps.accuracy) + ' m' };
      case 'far': return { cls: 'bad', title: 'Di luar radius kantor', detail: gps.jarak + ' m dari kantor (maks ' + c.radius_meter + ' m)' };
      case 'lowacc': return { cls: 'warn', title: 'Akurasi GPS kurang baik', detail: '±' + Math.round(gps.accuracy) + ' m (maks ' + c.max_accuracy_meter + ' m). Coba di tempat terbuka.' };
      case 'error': return { cls: 'bad', title: 'GPS bermasalah', detail: gps.msg };
      default: return { cls: 'info', title: 'Mencari lokasi…', detail: 'Mengambil koordinat GPS segar' };
    }
  }
  function paintGps() {
    const el = $('#ab-gps'); if (!el) return;
    const i = gpsInfo();
    el.innerHTML = '<div class="card p-3 flex items-center gap-3"><span class="dot dot-' + i.cls + (gps.state === 'loading' ? ' dot-pulse' : '') + '"></span>' +
      '<div class="flex-1 min-w-0"><div class="text-sm font-semibold">' + E(i.title) + '</div><div class="muted text-xs">' + E(i.detail) + '</div></div>' +
      '<button id="ab-refresh" class="icon-btn" aria-label="Refresh GPS">' + UI.icon('refresh') + '</button></div>';
  }
  async function refreshGps() {
    const my = ++gpsSeq;
    gps = { state: 'loading' }; paintGps(); updateBtn();
    try {
      const p = await API.getPosition();
      if (my !== gpsSeq || !root) return;
      gps = evalGps(p);
    } catch (e) {
      if (my !== gpsSeq || !root) return;
      gps = { state: 'error', msg: e.message };
    }
    paintGps(); updateBtn();
  }

  // ---------- Tampilan ----------
  function paintNotice() {
    const el = $('#ab-notice'); if (!el) return;
    const n = App.notice;
    el.innerHTML = n ? '<div class="note note-warn mb-4 flex items-start gap-2"><div class="flex-1">Sesi ' + E(API.dateLabel(n.tanggal)) + ' (' + E(n.nama_shift) +
      ') otomatis ditutup pukul ' + E(String(n.jam_pulang).slice(0, 5)) + ' karena lupa absen pulang. Lembur dihitung 0.</div>' +
      '<button id="ab-notice-x" class="shrink-0" aria-label="Tutup">' + UI.icon('x', 'w-4 h-4') + '</button></div>' : '';
  }
  function shiftText(x) {
    if (!x) return '';
    return x.cek_telat
      ? 'Masuk ' + x.jam_masuk_target + ' · Pulang ' + x.jam_pulang_target + (x.lintas_hari ? ' (+1 hari)' : '') + ' · Target ' + x.limit_jam_kerja + ' jam'
      : 'Jam masuk fleksibel · Target ' + x.limit_jam_kerja + ' jam';
  }
  function shiftInfo() {
    const el = $('#ab-shiftinfo'); if (!el) return;
    el.textContent = shiftText(App.state.shifts.filter(function (x) { return x.id_shift === selShift; })[0]);
  }
  function resultCard() {
    if (!lastResult) return '';
    const r = lastResult;
    return '<div class="card p-4 mb-4 res-card"><div class="flex items-center gap-2 font-semibold text-sm t-ok">' + UI.icon('check') + ' Absen pulang tercatat</div>' +
      '<div class="grid grid-cols-3 gap-2 mt-3 text-center">' +
      '<div><div class="muted text-xs">Masuk</div><div class="font-bold">' + E(String(r.jam_masuk).slice(0, 5)) + '</div></div>' +
      '<div><div class="muted text-xs">Pulang</div><div class="font-bold">' + E(String(r.jam_pulang).slice(0, 5)) + '</div></div>' +
      '<div><div class="muted text-xs">Total</div><div class="font-bold">' + API.minLabel(r.total_kerja_menit) + '</div></div></div>' +
      (r.total_lembur_menit > 0 ? '<div class="text-center mt-2"><span class="badge b-warn">Lembur ' + API.minLabel(r.total_lembur_menit) + '</span></div>' : '') + '</div>';
  }
  function heroIdle() {
    const shifts = App.state.shifts, div = App.state.profil.divisi;
    if (!shifts.some(function (x) { return x.id_shift === selShift; })) selShift = shifts.length ? shifts[0].id_shift : '';
    const opts = shifts.map(function (x) {
      return '<option value="' + E(x.id_shift) + '"' + (x.id_shift === selShift ? ' selected' : '') + '>' + E(x.nama_shift) + (x.divisi !== div ? ' · ' + E(x.divisi) : '') + '</option>';
    }).join('');
    return resultCard() + '<div class="card p-5">' +
      '<div class="text-center"><div class="muted text-sm">' + E(API.dateLong(API.now())) + '</div>' +
      '<div id="ab-clock" class="big-time">--:--:--</div><div class="muted text-xs">WIB · sinkron waktu server</div></div>' +
      '<label class="lbl">Shift</label><select id="ab-shift" class="input">' + opts + '</select>' +
      '<div id="ab-shiftinfo" class="muted text-xs mt-2"></div>' +
      '<label class="lbl">Catatan (opsional)</label><textarea id="ab-note" rows="2" class="input" placeholder="Contoh: datang lebih awal">' + E(note) + '</textarea>' +
      '<button id="ab-btn" class="btn btn-ok btn-lg mt-4">' + UI.icon('check') + ' Absen Masuk</button>' +
      '<div id="ab-hint" class="text-center text-xs mt-2 muted"></div></div>';
  }
  function heroActive(s) {
    const telat = s.menit_telat > 0 ? '<span class="badge b-warn">Terlambat ' + s.menit_telat + 'm</span>' : '<span class="badge b-ok">' + E(s.keterangan_masuk || 'Tepat Waktu') + '</span>';
    return '<div class="card p-5"><div class="flex items-center justify-between"><span class="badge b-info"><span class="dot dot-info dot-pulse mr-1" style="width:8px;height:8px"></span>SESI AKTIF</span>' + telat + '</div>' +
      '<div class="text-center mt-3"><div class="muted text-sm">' + E(s.nama_shift) + ' · masuk ' + E(String(s.jam_masuk).slice(0, 5)) + ' WIB</div>' +
      '<div id="ab-timer" class="big-time">00:00:00</div><div class="muted text-xs">durasi kerja berjalan</div></div>' +
      '<div class="mt-4"><div class="bar"><i id="ab-bar"></i></div><div class="flex justify-between text-xs muted mt-1"><span id="ab-pct">0%</span>' +
      '<span>Target selesai ' + E(s.target_selesai) + (s.target_lintas_hari ? ' (besok)' : '') + ' · ' + s.limit_jam_kerja + ' jam</span></div></div>' +
      '<div id="ab-lembur" class="mt-3"></div>' +
      '<label class="lbl">Catatan pulang (opsional)</label><textarea id="ab-note" rows="2" class="input" placeholder="Catatan tambahan">' + E(note) + '</textarea>' +
      '<button id="ab-btn" class="btn btn-bad btn-lg mt-4">' + UI.icon('logout') + ' Absen Pulang</button>' +
      '<div id="ab-hint" class="text-center text-xs mt-2 muted"></div></div>';
  }
  function paintHero() {
    const el = $('#ab-hero'); if (!el) return;
    const s = S();
    el.innerHTML = s ? heroActive(s) : heroIdle();
    shiftInfo(); tick(); updateBtn();
  }

  // ---------- Timer & tombol ----------
  function tick() {
    if (!root) return;
    const s = S();
    if (!s) { const c = $('#ab-clock'); if (c) c.textContent = API.clockWib(API.now()); return; }
    const sec = Math.max(0, Math.floor((API.now() - s.timestamp_masuk_ms) / 1000));
    const limitSec = s.limit_jam_kerja * 3600;
    const pct = Math.min(100, sec / limitSec * 100);
    const t = $('#ab-timer'), bar = $('#ab-bar'), pc = $('#ab-pct'), lb = $('#ab-lembur');
    if (t) t.textContent = API.dur(sec);
    if (bar) bar.style.width = pct.toFixed(1) + '%';
    if (pc) pc.textContent = Math.floor(pct) + '%';
    if (lb) {
      const extra = Math.floor(sec / 60) - s.limit_jam_kerja * 60, min = CFG().min_lembur_menit;
      const html = extra >= min ? '<div class="note note-warn">Lembur berjalan ' + API.minLabel(extra) + ' · dihitung penuh</div>'
        : extra >= 0 ? '<div class="note note-ok">Target ' + s.limit_jam_kerja + ' jam tercapai · lembur dihitung bila lebih dari ' + min + ' menit</div>' : '';
      if (lb.dataset.k !== html) { lb.dataset.k = html; lb.innerHTML = html; }
    }
    updateBtn();
  }
  function updateBtn() {
    const b = $('#ab-btn'), h = $('#ab-hint'); if (!b || !h) return;
    const s = S(); let ok = gps.state === 'ok', hint = '';
    if (!ok) { const i = gpsInfo(); hint = i.title + (gps.state === 'loading' ? '' : ' — ' + i.detail); }
    if (s) {
      const sisa = Math.ceil(CFG().cooldown_pulang_menit * 60 - (API.now() - s.timestamp_masuk_ms) / 1000);
      if (sisa > 0) { ok = false; if (gps.state === 'ok') hint = 'Tombol pulang aktif dalam ' + API.mmss(sisa); }
    } else if (!selShift) { ok = false; hint = 'Tidak ada shift aktif. Hubungi Admin.'; }
    b.disabled = busy || !ok; h.textContent = hint;
  }

  // ---------- Aksi ----------
  async function submit() {
    if (busy) return;
    const s = S();
    if (s) {
      const sec = Math.max(0, Math.floor((API.now() - s.timestamp_masuk_ms) / 1000));
      const yes = await UI.confirm({ title: 'Absen pulang sekarang?', message: 'Durasi kerja saat ini ' + API.dur(sec) + '. Pastikan pekerjaan Anda sudah selesai.', okText: 'Ya, Pulang', okClass: 'btn-bad' });
      if (!yes) return;
    }
    busy = true; UI.busy($('#ab-btn'), true, 'Memproses…');
    try {
      let p;
      try { p = await API.getPosition(); } catch (err) { gps = { state: 'error', msg: err.message }; paintGps(); throw err; }
      gps = evalGps(p); paintGps();
      if (gps.state !== 'ok') { const i = gpsInfo(); throw new API.ApiError(i.title + ' — ' + i.detail, 'GPS_LOCAL'); }
      const base = { lat: p.lat, lng: p.lng, accuracy: p.accuracy, catatan: note.trim() };
      const res = s
        ? await API.authed('clock_out', Object.assign({ id_transaksi: s.id_transaksi }, base))
        : await API.authed('clock_in', Object.assign({ id_shift: selShift }, base));
      App.state.sesi_aktif = res.data.sesi_aktif || null;
      lastResult = s ? res.data.hasil : null; note = '';
      UI.toast(res.message, 'ok', 5000);
    } catch (e) {
      UI.toast(e.message, 'bad', 5500);
      if (['SESI_AKTIF', 'AUTO_CLOSED', 'SESI_TIDAK_AKTIF', 'NOT_FOUND'].indexOf(e.code) >= 0) { try { await App.refreshState(); } catch (x) { /* abaikan */ } }
      else if (['GPS_AKURASI', 'GPS_INVALID', 'LUAR_RADIUS'].indexOf(e.code) >= 0) refreshGps();
    } finally {
      busy = false;
      if (root) { paintNotice(); paintHero(); }
    }
  }

  function onClick(e) {
    const t = e.target.closest('button'); if (!t) return;
    if (t.id === 'ab-refresh') refreshGps();
    else if (t.id === 'ab-btn') submit();
    else if (t.id === 'ab-notice-x') { App.notice = null; paintNotice(); }
  }
  function onInput(e) {
    if (e.target.id === 'ab-shift') { selShift = e.target.value; shiftInfo(); }
    else if (e.target.id === 'ab-note') note = e.target.value;
  }

  w.Absen = {
    render(el) {
      root = el; gps = { state: 'loading' };
      el.innerHTML = '<div class="p-4"><div id="ab-notice"></div><div id="ab-gps" class="mb-4"></div><div id="ab-hero"></div></div>';
      el.addEventListener('click', onClick);
      el.addEventListener('input', onInput);
      el.addEventListener('change', onInput);
      paintNotice(); paintGps(); paintHero(); refreshGps();
      clearInterval(timer); timer = setInterval(tick, 1000);
    },
    destroy() { clearInterval(timer); timer = null; root = null; gpsSeq++; },
    sync() { if (root) { paintNotice(); paintHero(); } }
  };
})(window);

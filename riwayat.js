/* riwayat.js — Tab Riwayat (statistik + log bulanan) dan Tab Pengajuan (Izin/Sakit/Cuti) */
(function (w) {
  'use strict';
  const E = UI.esc;

  // =====================================================================
  //  RIWAYAT
  // =====================================================================
  let root = null, cur = '', months = [];
  const q = (s) => (root ? root.querySelector(s) : null);

  function chips() {
    const el = q('#rw-m'); if (!el) return;
    el.innerHTML = months.map(function (m) {
      return '<button class="chip' + (m.value === cur ? ' on' : '') + '" data-m="' + m.value + '">' + E(API.monthShort(m.value)) + '</button>';
    }).join('');
    const on = el.querySelector('.on'); if (on && on.scrollIntoView) on.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  function stat(label, val, sub, cls) {
    return '<div class="card p-4"><div class="muted text-xs">' + label + '</div><div class="text-2xl font-bold mt-1 ' + (cls || '') + '">' + val +
      '</div><div class="muted text-xs mt-1">' + (sub || '&nbsp;') + '</div></div>';
  }
  function logItem(r) {
    const kh = r.Status_Kehadiran, open = r.Status_Sesi === 'OPEN', telat = Number(r.Menit_Telat) || 0, lembur = Number(r.Total_Lembur_Menit) || 0;
    let cls = 'ok', tag = 'Hadir';
    if (kh !== 'Hadir') { cls = kh === 'Sakit' ? 'bad' : kh === 'Izin' ? 'info' : 'vio'; tag = kh; }
    else if (open) { cls = 'info'; tag = 'Berjalan'; }
    else if (telat > 0) { cls = 'warn'; }
    const shift = r.Nama_Shift && r.Nama_Shift !== '-' ? E(r.Nama_Shift) : '';
    const waktu = kh === 'Hadir'
      ? E(String(r.Jam_Masuk).slice(0, 5)) + ' – ' + (open ? 'berjalan' : E(String(r.Jam_Pulang).slice(0, 5))) + (open ? '' : ' · Kerja ' + API.minLabel(r.Total_Kerja_Menit))
      : E(r.Keterangan_Masuk || kh);
    const badges = '<span class="badge b-' + cls + '">' + E(tag) + '</span>' +
      (kh === 'Hadir' && telat > 0 ? ' <span class="badge b-warn">Telat ' + telat + 'm</span>' : '') +
      (lembur > 0 ? ' <span class="badge b-vio">Lembur ' + API.minLabel(lembur) + '</span>' : '');
    const cat = r.Catatan_Keterangan ? '<div class="muted text-xs mt-2 line-clamp-2">' + E(r.Catatan_Keterangan) + '</div>' : '';
    return '<div class="card p-3 log-item l-' + cls + '"><div class="flex items-start justify-between gap-2"><div class="min-w-0">' +
      '<div class="font-semibold text-sm">' + E(API.dateLabel(r.Tanggal)) + '</div>' +
      '<div class="muted text-xs mt-0.5">' + (shift ? shift + ' · ' : '') + waktu + '</div></div>' +
      '<div class="text-right shrink-0 space-y-1">' + badges + '</div></div>' + cat + '</div>';
  }
  function view(d) {
    const s = d.statistik;
    const lain = [];
    if (s.sakit) lain.push('Sakit ' + s.sakit);
    if (s.izin) lain.push('Izin ' + s.izin);
    if (s.cuti) lain.push('Cuti ' + s.cuti);
    return '<div class="grid grid-cols-2 gap-3">' +
      stat('Hadir', s.hadir, 'hari', 't-ok') + stat('Terlambat', s.kali_telat + 'x', s.total_menit_telat + ' menit', s.kali_telat ? 't-warn' : '') +
      stat('Total Kerja', API.num(s.total_jam_kerja), 'jam') + stat('Lembur', API.num(s.total_jam_lembur), s.total_menit_lembur + ' menit', s.total_menit_lembur ? 't-info' : '') + '</div>' +
      (lain.length ? '<div class="card2 p-3 mt-3 text-sm text-center muted">' + lain.join(' · ') + '</div>' : '') +
      '<div class="font-bold mt-5 mb-2">Log ' + E(API.monthLong(d.periode)) + '</div>' +
      '<div class="space-y-2">' + (d.riwayat.length ? d.riwayat.map(logItem).join('') : UI.empty('Belum ada data absensi di bulan ini.')) + '</div>';
  }
  async function loadRiwayat() {
    const body = q('#rw-b'); if (!body) return;
    const my = cur; body.innerHTML = UI.skeleton(4);
    try {
      const r = await API.authed('get_user_history', { periode_bulan: my }, { retry: true });
      if (root && my === cur) q('#rw-b').innerHTML = view(r.data);
    } catch (e) { if (root && my === cur) q('#rw-b').innerHTML = UI.errorBox(e.message, 'rw-retry'); }
  }

  w.Riwayat = {
    render(el) {
      root = el; months = API.monthList(12); cur = months[0].value;
      el.innerHTML = '<div class="p-4 space-y-4"><div id="rw-m" class="chips -mx-4 px-4"></div><div id="rw-b"></div></div>';
      el.addEventListener('click', function (e) {
        const b = e.target.closest('[data-m]');
        if (b && b.dataset.m !== cur) { cur = b.dataset.m; chips(); loadRiwayat(); }
        else if (e.target.closest('#rw-retry')) loadRiwayat();
      });
      chips(); loadRiwayat();
    },
    destroy() { root = null; }
  };

  // =====================================================================
  //  PENGAJUAN
  // =====================================================================
  let proot = null, jenis = 'Izin';
  const pq = (s) => (proot ? proot.querySelector(s) : null);
  const STATUS = { PENDING: ['b-warn', 'Menunggu'], APPROVED: ['b-ok', 'Disetujui'], REJECTED: ['b-bad', 'Ditolak'] };
  const JENIS_CLS = { Izin: 'b-info', Sakit: 'b-bad', Cuti: 'b-vio' };

  function pgItem(x) {
    const st = STATUS[x.Status] || ['b-info', x.Status];
    return '<div class="card p-3"><div class="flex items-center justify-between gap-2"><div><span class="badge ' + (JENIS_CLS[x.Jenis] || 'b-info') + '">' + E(x.Jenis) +
      '</span> <span class="text-sm font-semibold ml-1">' + E(API.dateLabel(x.Tanggal_Terkait)) + '</span></div><span class="badge ' + st[0] + '">' + st[1] + '</span></div>' +
      '<div class="text-sm mt-2">' + E(x.Alasan) + '</div>' +
      (x.Catatan_Admin ? '<div class="note note-warn mt-2">Admin: ' + E(x.Catatan_Admin) + '</div>' : '') + '</div>';
  }
  async function loadPengajuan() {
    const el = pq('#pj-list'); if (!el) return;
    el.innerHTML = UI.skeleton(2);
    try {
      const r = await API.authed('get_user_history', {}, { retry: true });
      const box = pq('#pj-list');
      if (box) box.innerHTML = r.data.pengajuan.length ? '<div class="space-y-2">' + r.data.pengajuan.map(pgItem).join('') + '</div>' : UI.empty('Belum ada pengajuan.');
    } catch (e) { const box = pq('#pj-list'); if (box) box.innerHTML = UI.errorBox(e.message, 'pj-retry'); }
  }
  async function submitPengajuan(btn) {
    const tgl = pq('#pj-tgl').value, alasan = pq('#pj-alasan').value.trim();
    if (!tgl) return UI.toast('Pilih tanggal terlebih dahulu.', 'warn');
    if (!alasan) return UI.toast('Alasan wajib diisi.', 'warn');
    UI.busy(btn, true, 'Mengirim…');
    try {
      const r = await API.authed('submit_pengajuan', { jenis: jenis, tanggal_terkait: tgl, alasan: alasan });
      UI.toast(r.message, 'ok', 4500);
      if (proot) { pq('#pj-alasan').value = ''; loadPengajuan(); }
    } catch (e) { UI.toast(e.message, 'bad', 5000); }
    finally { if (proot) UI.busy(btn, false); }
  }

  w.Pengajuan = {
    render(el) {
      proot = el; jenis = 'Izin';
      el.innerHTML = '<div class="p-4 space-y-5"><div class="card p-4"><div class="font-bold mb-3">Ajukan Ketidakhadiran</div>' +
        '<div class="seg" id="pj-jenis">' + ['Izin', 'Sakit', 'Cuti'].map(function (j) { return '<button data-j="' + j + '"' + (j === jenis ? ' class="on"' : '') + '>' + j + '</button>'; }).join('') + '</div>' +
        '<label class="lbl">Tanggal</label><input id="pj-tgl" type="date" class="input" value="' + API.todayWib() + '">' +
        '<label class="lbl">Alasan</label><textarea id="pj-alasan" rows="3" class="input" placeholder="Tulis alasan singkat dan jelas"></textarea>' +
        '<button id="pj-submit" class="btn btn-primary btn-lg mt-4">' + UI.icon('file') + ' Kirim Pengajuan</button></div>' +
        '<div><div class="font-bold mb-2">Riwayat Pengajuan</div><div id="pj-list"></div></div></div>';
      el.addEventListener('click', function (e) {
        const j = e.target.closest('[data-j]');
        if (j) { jenis = j.dataset.j; el.querySelectorAll('#pj-jenis button').forEach(function (b) { b.classList.toggle('on', b.dataset.j === jenis); }); }
        else if (e.target.closest('#pj-submit')) submitPengajuan(e.target.closest('#pj-submit'));
        else if (e.target.closest('#pj-retry')) loadPengajuan();
      });
      loadPengajuan();
    },
    destroy() { proot = null; }
  };
})(window);

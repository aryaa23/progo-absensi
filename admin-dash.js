/* admin-dash.js — Shell tab Admin + Sub-tab Monitor harian + Approval Center */
(function (w) {
  'use strict';
  const E = UI.esc;
  let root = null, sub = 'monitor', subMod = null;
  const SUBS = [['monitor', 'Monitor'], ['approval', 'Approval'], ['rekap', 'Rekap'], ['karyawan', 'Karyawan'], ['config', 'Config']];
  const mods = () => ({ monitor: Monitor, approval: Approval, rekap: w.AdminRekap, karyawan: w.AdminManage.Karyawan, config: w.AdminManage.Config });

  // ---------- Shell ----------
  function chips() {
    const el = root && root.querySelector('#ad-chips'); if (!el) return;
    el.innerHTML = SUBS.map(function (s) {
      const badge = s[0] === 'approval' && AdminView.pending > 0 ? ' <span class="badge b-bad ml-1">' + AdminView.pending + '</span>' : '';
      return '<button class="chip' + (s[0] === sub ? ' on' : '') + '" data-sub="' + s[0] + '">' + s[1] + badge + '</button>';
    }).join('');
  }
  function stopSub() { if (subMod && subMod.destroy) subMod.destroy(); subMod = null; }
  function go(s) {
    stopSub(); sub = s; chips();
    const body = root.querySelector('#ad-body'), el = document.createElement('div');
    body.replaceChildren(el);
    subMod = mods()[s]; subMod.render(el);
  }
  const AdminView = {
    pending: 0, go: go,
    render(el) {
      root = el;
      el.innerHTML = '<div class="pt-3"><div id="ad-chips" class="chips px-4"></div><div id="ad-body" class="p-4"></div></div>';
      el.addEventListener('click', function (e) { const b = e.target.closest('[data-sub]'); if (b) go(b.dataset.sub); });
      chips(); go(sub);
    },
    destroy() { stopSub(); root = null; },
    setPending(n) { AdminView.pending = n; if (root) chips(); }
  };

  // ---------- Data dashboard (dipakai Monitor & Approval) ----------
  const Dash = {
    data: null,
    async load() {
      const r = await API.authed('admin_dashboard', {}, { retry: true });
      Dash.data = r.data; AdminView.setPending(r.data.ringkasan.pending);
      return r.data;
    }
  };

  // ---------- Monitor ----------
  const Monitor = {
    el: null, tr: null, tt: null,
    render(el) {
      Monitor.el = el; el.innerHTML = UI.skeleton(4);
      el.addEventListener('click', function (e) {
        if (e.target.closest('#mn-refresh') || e.target.closest('#mn-retry')) Monitor.load(false);
        else if (e.target.closest('[data-goto]')) go(e.target.closest('[data-goto]').dataset.goto);
      });
      Monitor.load(false);
      Monitor.tr = setInterval(function () { Monitor.load(true); }, 60000);
      Monitor.tt = setInterval(Monitor.tick, 1000);
    },
    destroy() { clearInterval(Monitor.tr); clearInterval(Monitor.tt); Monitor.el = null; },
    async load(silent) {
      if (!Monitor.el) return;
      if (!silent) Monitor.el.querySelector('#mn-refresh') ? 0 : (Monitor.el.innerHTML = UI.skeleton(4));
      try { const d = await Dash.load(); if (Monitor.el) Monitor.paint(d); }
      catch (e) { if (Monitor.el && !silent) Monitor.el.innerHTML = UI.errorBox(e.message, 'mn-retry'); }
    },
    tick() {
      if (!Monitor.el) return;
      Monitor.el.querySelectorAll('[data-ts]').forEach(function (n) { n.textContent = API.dur((API.now() - Number(n.dataset.ts)) / 1000); });
    },
    paint(d) {
      const r = d.ringkasan;
      const row = function (l, s, right, extra) {
        return '<div class="row"><div class="min-w-0"><div class="font-semibold text-sm truncate">' + E(l) + '</div><div class="muted text-xs truncate">' + E(s) +
          '</div></div><div class="text-right shrink-0">' + right + (extra || '') + '</div></div>';
      };
      const box = function (label, n, cls, goto) {
        return '<div class="sum-box"' + (goto ? ' data-goto="' + goto + '" style="cursor:pointer"' : '') + '><div class="text-xl font-extrabold ' + cls + '">' + n +
          '</div><div class="muted" style="font-size:10px">' + label + '</div></div>';
      };
      const sect = function (title, list, html, open) {
        return '<details class="card mb-3"' + (open ? ' open' : '') + '><summary class="sum-row"><span class="font-semibold text-sm">' + title +
          '</span><span class="badge b-info">' + list + '</span></summary><div class="p-3 pt-0 space-y-2">' + (html || UI.empty('Tidak ada data.')) + '</div></details>';
      };
      const telat = d.absen_hari_ini.filter(function (o) { return (Number(o.Menit_Telat) || 0) > 0 && o.Status_Kehadiran === 'Hadir'; });
      const onShift = d.on_shift.map(function (o) {
        return row(o.Nama, o.Nama_Shift + ' · masuk ' + String(o.Jam_Masuk).slice(0, 5),
          '<div class="font-bold tabular-nums text-sm" data-ts="' + o.Timestamp_Masuk_ms + '">00:00:00</div>',
          Number(o.Menit_Telat) > 0 ? '<span class="badge b-warn">Telat ' + o.Menit_Telat + 'm</span>' : '');
      }).join('');
      const telatHtml = telat.map(function (o) {
        return row(o.Nama, o.Nama_Shift + ' · masuk ' + String(o.Jam_Masuk).slice(0, 5), '<span class="badge b-warn">Telat ' + o.Menit_Telat + 'm</span>');
      }).join('');
      const belum = d.belum_masuk.map(function (o) { return row(o.Nama, 'PIN ' + o.PIN, '<span class="badge b-bad">' + E(o.Divisi) + '</span>'); }).join('');
      const hariIni = d.absen_hari_ini.map(function (o) {
        const h = o.Status_Kehadiran === 'Hadir';
        const right = h ? (o.Status_Sesi === 'OPEN' ? '<span class="badge b-info">Berjalan</span>' : '<span class="badge b-ok">Pulang ' + E(String(o.Jam_Pulang).slice(0, 5)) + '</span>') : '<span class="badge b-vio">' + E(o.Status_Kehadiran) + '</span>';
        return row(o.Nama, h ? o.Nama_Shift + ' · masuk ' + String(o.Jam_Masuk).slice(0, 5) : (o.Keterangan_Masuk || ''), right);
      }).join('');
      Monitor.el.innerHTML = '<div class="flex items-center justify-between mb-3"><div><div class="font-bold">Monitor Hari Ini</div><div class="muted text-xs">' +
        E(API.dateLabel(d.tanggal)) + ' · auto-refresh 60 dtk</div></div><button id="mn-refresh" class="icon-btn" aria-label="Refresh">' + UI.icon('refresh') + '</button></div>' +
        '<div class="grid grid-cols-5 gap-2 mb-4">' + box('Hadir', r.hadir, 't-ok') + box('On Shift', r.on_shift, 't-info') + box('Telat', r.telat, 't-warn') +
        box('Belum', r.belum_masuk, 't-bad') + box('Pending', r.pending, '', 'approval') + '</div>' +
        sect('On Shift', d.on_shift.length, onShift, true) + sect('Telat Hari Ini', telat.length, telatHtml, telat.length > 0) +
        sect('Belum Masuk', d.belum_masuk.length, belum, d.belum_masuk.length > 0) + sect('Absensi Hari Ini', d.absen_hari_ini.length, hariIni, false);
      Monitor.tick();
    }
  };

  // ---------- Approval Center ----------
  const Approval = {
    el: null, items: {},
    render(el) {
      Approval.el = el; el.innerHTML = UI.skeleton(3);
      el.addEventListener('click', Approval.click);
      Approval.load();
    },
    destroy() { Approval.el = null; },
    async load() {
      if (!Approval.el) return;
      try { const d = await Dash.load(); if (Approval.el) Approval.paint(d.antrean_pengajuan); }
      catch (e) { if (Approval.el) Approval.el.innerHTML = UI.errorBox(e.message, 'ap-retry'); }
    },
    paint(list) {
      Approval.items = {};
      list.forEach(function (x) { Approval.items[x.ID_Pengajuan] = x; });
      const cls = { Izin: 'b-info', Sakit: 'b-bad', Cuti: 'b-vio' };
      Approval.el.innerHTML = '<div class="font-bold mb-3">Antrean Pengajuan <span class="badge b-warn ml-1">' + list.length + '</span></div>' +
        (list.length ? '<div class="space-y-3">' + list.map(function (x) {
          return '<div class="card p-4"><div class="flex items-start justify-between gap-2"><div class="min-w-0"><div class="font-semibold">' + E(x.Nama) +
            '</div><div class="muted text-xs">PIN ' + E(x.PIN) + ' · diajukan ' + E(String(x.Tanggal_Pengajuan).slice(0, 16)) + '</div></div>' +
            '<span class="badge ' + (cls[x.Jenis] || 'b-info') + '">' + E(x.Jenis) + '</span></div>' +
            '<div class="text-sm mt-2"><span class="muted">Tanggal:</span> <b>' + E(API.dateLabel(x.Tanggal_Terkait)) + '</b></div>' +
            '<div class="text-sm mt-1">' + E(x.Alasan) + '</div>' +
            '<div class="grid grid-cols-2 gap-2 mt-3"><button class="btn btn-ghost !py-2.5" data-rej="' + E(x.ID_Pengajuan) + '">' + UI.icon('x') + ' Tolak</button>' +
            '<button class="btn btn-ok !py-2.5" data-acc="' + E(x.ID_Pengajuan) + '">' + UI.icon('check') + ' ACC</button></div></div>';
        }).join('') + '</div>' : '<div class="card p-6">' + UI.empty('Tidak ada pengajuan yang menunggu. 🎉') + '</div>');
    },
    click(e) {
      const acc = e.target.closest('[data-acc]'), rej = e.target.closest('[data-rej]');
      if (e.target.closest('#ap-retry')) return Approval.load();
      if (acc) return Approval.decide(acc.dataset.acc, 'APPROVED', '', acc);
      if (rej) Approval.reject(rej.dataset.rej);
    },
    reject(id) {
      const x = Approval.items[id]; if (!x) return;
      UI.sheet({
        title: 'Tolak pengajuan',
        html: '<p class="muted text-sm">' + E(x.Nama) + ' · ' + E(x.Jenis) + ' · ' + E(API.dateLabel(x.Tanggal_Terkait)) + '</p>' +
          '<label class="lbl">Catatan Admin (wajib)</label><textarea id="rj-note" rows="3" class="input" placeholder="Alasan penolakan"></textarea>' +
          '<button id="rj-go" class="btn btn-bad btn-lg mt-4">Tolak Pengajuan</button>',
        onMount: function (b, close) {
          b.querySelector('#rj-go').onclick = function () {
            const n = b.querySelector('#rj-note').value.trim();
            if (!n) return UI.toast('Catatan wajib diisi saat menolak.', 'warn');
            close(); Approval.decide(id, 'REJECTED', n, null);
          };
        }
      });
    },
    async decide(id, decision, catatan, btn) {
      UI.busy(btn, true, 'Memproses…');
      try {
        const r = await API.authed('admin_process_approval', { id: id, decision: decision, catatan_admin: catatan });
        UI.toast(r.message, 'ok'); await Approval.load();
      } catch (e) {
        UI.toast(e.message, 'bad', 5000); UI.busy(btn, false);
        if (e.code === 'SUDAH_DIPROSES' || e.code === 'NOT_FOUND') Approval.load();
      }
    }
  };

  w.AdminView = AdminView;
  w.AdminDash = { Monitor: Monitor, Approval: Approval };
})(window);

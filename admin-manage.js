/* admin-manage.js — Sub-tab Kelola Karyawan (+ Reset HP) dan Config Sistem (+ Ambil Koordinat Lokasi Saya) */
(function (w) {
  'use strict';
  const E = UI.esc;

  // =====================================================================
  //  KARYAWAN
  // =====================================================================
  const K = {
    el: null, list: [], shifts: [],
    render(el) {
      K.el = el; el.innerHTML = UI.skeleton(4);
      el.addEventListener('click', K.click);
      K.load();
    },
    destroy() { K.el = null; },
    async load() {
      if (!K.el) return;
      try {
        const r = await API.authed('admin_manage_employee', { mode: 'LIST' }, { retry: true });
        K.list = r.data.employees; K.shifts = r.data.shifts;
        if (K.el) K.paint();
      } catch (e) { if (K.el) K.el.innerHTML = UI.errorBox(e.message, 'km-retry'); }
    },
    paint() {
      K.el.innerHTML = '<div class="flex items-center justify-between mb-3"><div class="font-bold">Karyawan <span class="badge b-info ml-1">' + K.list.length + '</span></div>' +
        '<button class="btn btn-primary !py-2 !px-3 text-sm" data-add>' + UI.icon('plus', 'w-4 h-4') + ' Tambah</button></div><div class="space-y-3">' +
        K.list.map(function (x) {
          return '<div class="card p-3"><div class="flex items-start justify-between gap-2"><div class="min-w-0">' +
            '<div class="font-semibold truncate">' + E(x.nama_lengkap) + '</div>' +
            '<div class="muted text-xs">PIN ' + E(x.pin) + ' · ' + E(x.divisi) + ' · ' + E(x.default_shift_id) + '</div>' +
            '<div class="muted text-xs">Login terakhir: ' + E(x.terakhir_login || '—') + '</div></div>' +
            '<div class="text-right shrink-0 space-y-1"><span class="badge ' + (x.role === 'ADMIN' ? 'b-vio' : 'b-info') + '">' + E(x.role) + '</span><br>' +
            '<span class="badge ' + (x.status === 'AKTIF' ? 'b-ok' : 'b-bad') + '">' + E(x.status) + '</span></div></div>' +
            '<div class="flex gap-2 mt-3"><button class="btn btn-ghost !py-2 flex-1 text-sm" data-edit="' + E(x.pin) + '">' + UI.icon('edit', 'w-4 h-4') + ' Edit</button>' +
            '<button class="btn btn-ghost !py-2 flex-1 text-sm" data-reset="' + E(x.pin) + '"' + (x.device_terikat ? '' : ' disabled') + '>' + UI.icon('refresh', 'w-4 h-4') + ' Reset HP</button></div>' +
            '<div class="muted text-xs mt-1">' + (x.device_terikat ? 'HP sudah terikat' : 'Belum ada HP terikat') + '</div></div>';
        }).join('') + '</div>';
    },
    click(e) {
      if (e.target.closest('#km-retry')) return K.load();
      if (e.target.closest('[data-add]')) return K.form(null);
      const ed = e.target.closest('[data-edit]'), rs = e.target.closest('[data-reset]');
      if (ed) K.form(K.list.filter(function (x) { return x.pin === ed.dataset.edit; })[0]);
      else if (rs && !rs.disabled) K.reset(rs.dataset.reset);
    },
    async reset(pin) {
      const x = K.list.filter(function (r) { return r.pin === pin; })[0]; if (!x) return;
      const ok = await UI.confirm({ title: 'Reset HP ' + x.nama_lengkap + '?', message: 'Karyawan bisa login dari HP baru dan perangkat lama tidak berlaku lagi.', okText: 'Reset HP', okClass: 'btn-bad' });
      if (!ok) return;
      try {
        const r = await API.authed('admin_manage_employee', { mode: 'RESET_DEVICE', employee_data: { pin: pin } });
        UI.toast(r.message, 'ok', 4500); K.load();
      } catch (er) { UI.toast(er.message, 'bad', 5000); }
    },
    form(emp) {
      const edit = !!emp;
      const e = emp || { pin: '', nama_lengkap: '', role: 'USER', divisi: 'PROBOX', default_shift_id: K.shifts.length ? K.shifts[0].id_shift : '', status: 'AKTIF' };
      const sel = function (id, label, opts, val) {
        return '<label class="lbl">' + label + '</label><select id="' + id + '" class="input">' + opts.map(function (o) {
          return '<option value="' + E(o[0]) + '"' + (o[0] === val ? ' selected' : '') + '>' + E(o[1]) + '</option>';
        }).join('') + '</select>';
      };
      UI.sheet({
        title: edit ? 'Edit Karyawan' : 'Tambah Karyawan',
        html: '<label class="lbl" style="margin-top:0">PIN (4 digit)</label><input id="kf-pin" class="input" inputmode="numeric" maxlength="4" value="' + E(e.pin) + '"' + (edit ? ' disabled' : '') + '>' +
          '<label class="lbl">Nama lengkap</label><input id="kf-nama" class="input" value="' + E(e.nama_lengkap) + '">' +
          sel('kf-role', 'Role', [['USER', 'USER (Karyawan)'], ['ADMIN', 'ADMIN']], e.role) +
          sel('kf-div', 'Divisi', [['PROBOX', 'PROBOX'], ['GOKU', 'GOKU']], e.divisi) +
          sel('kf-shift', 'Shift default', K.shifts.map(function (s) { return [s.id_shift, s.nama_shift]; }), e.default_shift_id) +
          sel('kf-status', 'Status', [['AKTIF', 'AKTIF'], ['NONAKTIF', 'NONAKTIF']], e.status) +
          '<button id="kf-save" class="btn btn-primary btn-lg mt-5">Simpan</button>',
        onMount: function (b, close) {
          const v = function (id) { return b.querySelector('#' + id).value.trim(); };
          b.querySelector('#kf-save').onclick = async function () {
            const pin = v('kf-pin');
            if (!/^\d{4}$/.test(pin)) return UI.toast('PIN harus 4 digit angka.', 'warn');
            if (!v('kf-nama')) return UI.toast('Nama lengkap wajib diisi.', 'warn');
            const btn = b.querySelector('#kf-save'); UI.busy(btn, true, 'Menyimpan…');
            try {
              const r = await API.authed('admin_manage_employee', {
                mode: edit ? 'UPDATE' : 'ADD',
                employee_data: { pin: pin, nama_lengkap: v('kf-nama'), role: v('kf-role'), divisi: v('kf-div'), default_shift_id: v('kf-shift'), status: v('kf-status') }
              });
              UI.toast(r.message, 'ok'); close(); K.load();
            } catch (er) { UI.toast(er.message, 'bad', 5000); UI.busy(btn, false); }
          };
        }
      });
    }
  };

  // =====================================================================
  //  CONFIG SISTEM
  // =====================================================================
  const GROUPS = [
    ['Lokasi Kantor', [['Lat_Kantor', 'Latitude kantor'], ['Lng_Kantor', 'Longitude kantor'], ['Radius_Meter', 'Radius absen (meter)'], ['Max_Accuracy_Meter', 'Maks. akurasi GPS (meter)']]],
    ['Aturan Kerja', [['Min_Lembur_Menit', 'Ambang lembur (menit)'], ['Jeda_Auto_Close_Jam', 'Jeda auto-close (jam)'], ['Cooldown_Pulang_Menit', 'Cooldown tombol pulang (menit)'], ['Tanggal_Cutoff', 'Tanggal cutoff periode (1–28)']]],
    ['Keamanan', [['Mode_Device_Lock', 'Kunci perangkat (1 PIN = 1 HP)']]]
  ];
  const C = {
    el: null, map: {},
    render(el) {
      C.el = el; el.innerHTML = UI.skeleton(3);
      el.addEventListener('click', C.click);
      C.load();
    },
    destroy() { C.el = null; },
    async load() {
      if (!C.el) return;
      try {
        const r = await API.authed('admin_config', { mode: 'GET' }, { retry: true });
        C.map = r.data.map;
        if (C.el) C.paint();
      } catch (e) { if (C.el) C.el.innerHTML = UI.errorBox(e.message, 'cf-retry'); }
    },
    paint() {
      C.el.innerHTML = '<div class="font-bold mb-3">Config Sistem</div>' + GROUPS.map(function (g) {
        const fields = g[1].map(function (f) {
          const val = C.map[f[0]];
          const input = f[0] === 'Mode_Device_Lock'
            ? '<select id="cf-' + f[0] + '" class="input"><option value="ON"' + (val === 'ON' ? ' selected' : '') + '>ON — 1 PIN 1 HP</option><option value="OFF"' + (val === 'OFF' ? ' selected' : '') + '>OFF — bebas perangkat</option></select>'
            : '<input id="cf-' + f[0] + '" class="input" type="number" step="any" inputmode="decimal" value="' + E(val) + '">';
          return '<label class="lbl">' + E(f[1]) + '</label>' + input;
        }).join('');
        const loc = g[0] === 'Lokasi Kantor'
          ? '<button class="btn btn-ghost w-full mt-4" data-loc>' + UI.icon('pin') + ' Ambil Koordinat Lokasi Saya</button><div id="cf-locinfo" class="muted text-xs mt-2"></div>' : '';
        return '<div class="card p-4 mb-3"><div class="font-semibold text-sm">' + g[0] + '</div>' + fields + loc + '</div>';
      }).join('') + '<button class="btn btn-primary btn-lg" data-save>Simpan Perubahan</button>';
    },
    click(e) {
      if (e.target.closest('#cf-retry')) return C.load();
      const loc = e.target.closest('[data-loc]'), sv = e.target.closest('[data-save]');
      if (loc) C.fillLoc(loc); else if (sv) C.save(sv);
    },
    async fillLoc(btn) {
      UI.busy(btn, true, 'Mengambil lokasi…');
      try {
        const p = await API.getPosition();
        C.el.querySelector('#cf-Lat_Kantor').value = p.lat.toFixed(6);
        C.el.querySelector('#cf-Lng_Kantor').value = p.lng.toFixed(6);
        C.el.querySelector('#cf-locinfo').textContent = 'Akurasi ±' + Math.round(p.accuracy) + ' m' + (p.accuracy > 30 ? ' — kurang presisi, ulangi di area terbuka.' : ' — baik.') + ' Tekan Simpan untuk menerapkan.';
        UI.toast('Koordinat terisi. Jangan lupa Simpan.', 'ok');
      } catch (er) { UI.toast(er.message, 'bad', 5000); }
      finally { if (C.el) UI.busy(btn, false); }
    },
    async save(btn) {
      const changes = {};
      GROUPS.forEach(function (g) {
        g[1].forEach(function (f) {
          const raw = C.el.querySelector('#cf-' + f[0]).value.trim();
          const now = f[0] === 'Mode_Device_Lock' ? raw : Number(raw);
          if (String(now) !== String(C.map[f[0]])) changes[f[0]] = f[0] === 'Mode_Device_Lock' ? raw : raw === '' ? '' : now;
        });
      });
      if (!Object.keys(changes).length) return UI.toast('Tidak ada perubahan.', 'info');
      UI.busy(btn, true, 'Menyimpan…');
      try {
        const r = await API.authed('admin_config', { mode: 'UPDATE', config_data: changes });
        C.map = r.data.map; UI.toast(r.message, 'ok');
        App.refreshState().catch(function () { /* abaikan */ });
        if (C.el) C.paint();
      } catch (er) { UI.toast(er.message, 'bad', 5500); UI.busy(btn, false); }
    }
  };

  w.AdminManage = { Karyawan: K, Config: C };
})(window);

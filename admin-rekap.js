/* admin-rekap.js — Sub-tab Rekap Bulanan: tabel, Download CSV, Salin / Kirim ringkasan WhatsApp */
(function (w) {
  'use strict';
  const E = UI.esc;
  let el = null, cur = '', data = null, months = [];
  const q = (s) => (el ? el.querySelector(s) : null);

  function download(name, text) {
    const blob = new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 600);
  }

  function table(d) {
    const rows = d.rows.map(function (r) {
      return '<tr><td><div class="font-semibold">' + E(r.Nama) + '</div><div class="muted" style="font-size:10px">' + E(r.Divisi) + '</div></td>' +
        '<td>' + r.Hadir + '</td><td>' + r.Sakit + '</td><td>' + r.Izin + '</td><td>' + r.Cuti + '</td>' +
        '<td>' + r.Kali_Telat + 'x <span class="muted">(' + r.Total_Menit_Telat + 'm)</span></td>' +
        '<td>' + API.num(r.Total_Jam_Kerja) + '</td>' +
        '<td>' + API.num(r.Total_Jam_Lembur) + ' <span class="muted">(' + r.Total_Menit_Lembur + 'm)</span></td></tr>';
    }).join('');
    const t = d.total;
    return '<div class="card overflow-x-auto"><table class="tbl"><thead><tr><th>Nama</th><th>Hadir</th><th>Sakit</th><th>Izin</th><th>Cuti</th><th>Telat</th><th>Kerja (j)</th><th>Lembur (j)</th></tr></thead>' +
      '<tbody>' + (rows || '<tr><td colspan="8" class="muted">Belum ada data.</td></tr>') + '</tbody>' +
      '<tfoot><tr><td>Total</td><td>' + t.Hadir + '</td><td>' + t.Sakit + '</td><td>' + t.Izin + '</td><td>' + t.Cuti + '</td><td>' + t.Kali_Telat + 'x</td>' +
      '<td>' + API.num(t.Total_Jam_Kerja) + '</td><td>' + API.num(t.Total_Jam_Lembur) + '</td></tr></tfoot></table></div>';
  }

  async function load() {
    const body = q('#rk-b'); if (!body) return;
    const my = cur; data = null; body.innerHTML = UI.skeleton(3);
    try {
      const r = await API.authed('admin_monthly_recap', { periode_bulan: my }, { retry: true });
      if (!el || my !== cur) return;
      data = r.data;
      q('#rk-b').innerHTML = '<div class="grid grid-cols-3 gap-2 mb-3">' +
        '<button class="btn btn-ghost !px-2 !py-2.5 text-sm" data-act="csv">' + UI.icon('download', 'w-4 h-4') + ' CSV</button>' +
        '<button class="btn btn-ghost !px-2 !py-2.5 text-sm" data-act="copy">' + UI.icon('copy', 'w-4 h-4') + ' Salin WA</button>' +
        '<button class="btn btn-ok !px-2 !py-2.5 text-sm" data-act="wa">' + UI.icon('share', 'w-4 h-4') + ' Kirim WA</button></div>' + table(data);
    } catch (e) { if (el && my === cur) q('#rk-b').innerHTML = UI.errorBox(e.message, 'rk-retry'); }
  }

  async function onClick(e) {
    if (e.target.closest('#rk-go') || e.target.closest('#rk-retry')) return load();
    const b = e.target.closest('[data-act]'); if (!b || !data) return;
    if (b.dataset.act === 'csv') { download('rekap-absensi-' + data.periode + '.csv', data.csv); UI.toast('File CSV diunduh.', 'ok'); }
    else if (b.dataset.act === 'copy') { const ok = await UI.copy(data.teks_wa); UI.toast(ok ? 'Ringkasan WA disalin.' : 'Gagal menyalin. Salin manual dari WhatsApp.', ok ? 'ok' : 'bad'); }
    else if (b.dataset.act === 'wa') w.open('https://wa.me/?text=' + encodeURIComponent(data.teks_wa), '_blank', 'noopener');
  }

  w.AdminRekap = {
    render(box) {
      el = box; months = API.monthList(12); cur = months[0].value; data = null;
      box.innerHTML = '<div class="flex items-center gap-2 mb-3"><select id="rk-m" class="input">' +
        months.map(function (m) { return '<option value="' + m.value + '">' + E(m.label) + '</option>'; }).join('') +
        '</select><button id="rk-go" class="icon-btn" aria-label="Muat ulang">' + UI.icon('refresh') + '</button></div><div id="rk-b"></div>';
      box.addEventListener('change', function (e) { if (e.target.id === 'rk-m') { cur = e.target.value; load(); } });
      box.addEventListener('click', onClick);
      load();
    },
    destroy() { el = null; data = null; }
  };
})(window);

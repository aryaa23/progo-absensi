# PROGO Absensi V3 — Frontend (Fase 2)

Web App mobile-first, dark mode (toggle light), tanpa build. Backend: Google Apps Script `v3.1.0-final`.

## Isi folder (upload semua ke root repo GitHub)
```
index.html        shell, Tailwind CDN, layar boot/login/utama
style.css         tema dark/light + komponen
manifest.json     PWA (Add to Home Screen)
icon.svg          ikon aplikasi
config.js         URL Web App GAS + konstanta
api.js            device_id, sesi, fetch text/plain, sinkron waktu server, GPS, format WIB
ui.js             tema, toast, bottom sheet, konfirmasi, skeleton, ikon
app.js            boot, login PIN, auto-login, router + bottom nav
absen.js          Tab Absen
riwayat.js        Tab Riwayat + Tab Pengajuan
admin-dash.js     Admin: shell sub-tab, Monitor, Approval
admin-rekap.js    Admin: Rekap bulanan (CSV, WA)
admin-manage.js   Admin: Karyawan (+Reset HP), Config (+Ambil Koordinat)
```

## Deploy ke Cloudflare Pages
1. Upload semua file di atas ke repo GitHub (root, bukan di dalam subfolder).
2. Cloudflare → Workers & Pages → Create → Pages → Connect to Git → pilih repo.
3. Framework preset: **None**. Build command: **kosong**. Build output directory: **/** (atau kosongkan).
4. Deploy, lalu buka URL `*.pages.dev` dari HP. GPS hanya jalan di HTTPS (Pages sudah HTTPS).

## Uji cepat
1. Login PIN `1331` (Admin) → tab Absen harus menampilkan GPS pill dan tombol Absen Masuk.
2. Jika tombol abu-abu: cek hint di bawah tombol (di luar radius / akurasi GPS / cooldown).
3. Tab Admin → Config → "Ambil Koordinat Lokasi Saya" untuk menyesuaikan titik kantor jika perlu.

## Catatan
- Deployment GAS harus **Execute as: Me** dan **Who has access: Anyone**. Setelah mengubah kode GAS, buat **New deployment/versi baru** agar URL `/exec` memakai kode terbaru.
- Request memakai `Content-Type: text/plain` agar tidak memicu preflight CORS.
- Timer durasi memakai `server_now_ms` (offset dihitung tiap respons), jadi akurat meski jam HP meleset.
- Tab Admin hanya muncul untuk akun Role ADMIN; otorisasi tetap divalidasi di server.
- Ikon PWA berupa SVG. Jika "Install app" tidak muncul di Chrome Android, tambahkan `icon-192.png` dan `icon-512.png` ke `manifest.json`.

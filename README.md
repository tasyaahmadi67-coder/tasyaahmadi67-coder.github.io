# 🌱 Agro Monitor
Template website pengamatan & perawatan tanaman untuk praktikum Agronomi, dipantau asisten dosen.
**Frontend:** GitHub Pages (HTML/CSS/JS). **Database:** Google Sheets lewat Google Apps Script. **Cuaca:** Open-Meteo (live, tanpa API key).

## Fitur
- Mahasiswa: catat penyiraman, pemupukan, pencabutan gulma, pengendalian hama/penyakit, tinggi & jumlah daun, foto. Cuaca saat itu ikut tercatat.
- Asisten dosen: lihat semua data, filter/cari, beri status (Disetujui / Perlu revisi) dan komentar, ekspor CSV, buka spreadsheet.
- Cuaca live + prakiraan 7 hari. Ikon + teks (tidak bergantung warna/suara).

## Pemasangan
1. Buat Google Sheets baru. Buka **Extensions > Apps Script**, tempel isi `apps-script/Code.gs`, simpan.
2. Jalankan fungsi `doPost` sekali dan setujui izin (Sheets + Drive).
3. **Deploy > New deployment > Web app**: Execute as *Me*, Who has access *Anyone*. Salin URL `/exec`.
4. Di Sheets, buat tab **Users** dengan header `kode | nama | peran | kelompok`. Isi tiap baris, `peran` = `mahasiswa` atau `asdos`. Contoh: `AGR-0017 | Tasya | mahasiswa | Kel 3`. Kode dibuat acak dan unik per orang.
5. Edit `config.js`: isi `APPS_SCRIPT_URL`, lokasi, koordinat lahan.
6. Upload semua file ke repo GitHub, lalu **Settings > Pages > Deploy from branch (main, /root)**.
7. Setiap kode Apps Script diubah, buat **New deployment** (versi baru) agar berlaku.

## Keamanan
Login memakai kode akses di spreadsheet, bukan akun Google. Cukup untuk data praktikum, **jangan** dipakai untuk data pribadi/sensitif. Jangan commit URL/kode yang ingin dirahasiakan. Kode akses tidak dikirim balik ke browser, dan mahasiswa hanya bisa melihat datanya sendiri (dicek di server).

## Kustomisasi
Daftar kegiatan, lokasi, koordinat: `config.js`. Kolom data: `HEAD` di `Code.gs`. Tampilan: `style.css`.

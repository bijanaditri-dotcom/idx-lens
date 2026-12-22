# IDX Lens

English: [README.md](README.md)

Proyek riset saham Indonesia. Backend yang sudah berjalan mengambil kuotasi
dan bar harga terbaru dari chart Yahoo Finance, menyimpannya ke MySQL, lalu
menyediakan endpoint baca berautentikasi lewat FastAPI.

Stage 0 diverifikasi secara lokal di Windows pada 30 Oktober 2026: enam simbol
berhasil disinkronkan, `/health` melaporkan database terhubung, dan
`/v1/quotes` yang diautentikasi mengembalikan enam baris. Ini catatan hasil
pengecekan saat itu. API belum tentu sedang berjalan, dan datanya bukan data
real time.

Stage 1 sudah selesai: source sudah di-push ke GitHub dan pengecekan backend
lolos di Windows dan Linux. Source dashboard visual ada di
[`web/`](web/README.md), bersama backend Python. Build GitHub Pages membaca
observasi yang sudah di-whitelist dari ekspor API privat di PC. Mode lokal
Next.js yang asli masih memakai data demo secara default. Deploy publik butuh
ekspor yang di-commit dan workflow Pages yang selesai. Model prediksi belum
dibuat.

## Mulai dari sini

Untuk instalasi Windows yang sudah berjalan, ikuti
[panduan Stage 1 GitHub](docs/stage1-github.md). Isinya: instalasi dependensi
development, verifikasi, commit pertama, dan push source ke repository baru.

Untuk dashboard visual, lihat [susunan repository](docs/repository-layout.md)
dan [`web/README.md`](web/README.md). Source-nya aplikasi React/TypeScript
dengan Next.js, plus runtime hosting Vinext/Cloudflare yang terpisah.

Untuk menjalankan tampilan visual dan menerbitkan preview publik gratis, ikuti
[Run and publish the dashboard](docs/public-dashboard.md). Build Pages memakai
UI yang sama. Untuk mengisi harga observasi dari API privat, ikuti
[API to public dashboard](docs/api-to-public-dashboard.md). Build production
butuh ekspor API lokal yang sudah divalidasi; mode demo harus dipilih secara
eksplisit. Model prediksi masih pekerjaan berikutnya.

## Isi repository

| Path | Fungsi |
| --- | --- |
| `README.md` | Versi bahasa Inggris dari README ini. |
| `web/` | Dashboard visual, styling, grafik, route server bawaannya, dan tes frontend. |
| `collector/sync_yahoo.py` | Satu kali jalan collector HTTP chart Yahoo; menulis kuotasi, bar, dan log sinkronisasi. |
| `collector/requirements.txt` | Dependensi collector. Implementasi HTTP tidak memakai yfinance. |
| `collector/.env.example` | Contoh konfigurasi collector; salin hanya untuk instalasi baru. |
| `api/main.py` | Endpoint FastAPI dan autentikasi bearer. |
| `api/requirements.txt` | Dependensi API. |
| `api/.env.example` | Contoh konfigurasi API lokal. |
| `sql/schema.sql` | Pembuatan database dan tabel, plus enam simbol awal. Ini bukan backup database. |
| `requirements.txt` | Menginstal dependensi collector dan API sekaligus. |
| `requirements-dev.txt` | Dependensi runtime plus pytest dan test client API. |
| `scripts/check_api.py` | Mengecek API lokal yang sedang berjalan tanpa menampilkan kredensial. |
| `scripts/check_git.py` | Mengecek file yang di-stage atau dilacak dari path terlarang dan beberapa pola kredensial umum. |
| `scripts/freeze_environment.py` | Mencatat versi paket yang terinstal untuk OS dan versi Python saat ini. |
| `ml/evaluate.py` | Membandingkan prototipe XGBoost dengan baseline sederhana pada bar harian yang tersimpan; lihat [Model evaluation](docs/model-evaluation.md). |
| `ml/requirements.txt` | Dependensi model yang opsional; collector dan API tidak membutuhkannya. |
| `tests/` | Tes collector, API, dan Git-check yang terisolasi. Tidak memanggil Yahoo dan tidak mengakses MySQL. |
| `.github/workflows/checks.yml` | Menjalankan pengecekan dengan Python 3.12 di runner Windows dan Linux. |
| `docs/` | Catatan setup, cakupan, integrasi, dan penjadwalan. |

## Instalasi baru

Gunakan Python 3.12 dan MySQL 8.0.19 atau lebih baru (dibutuhkan untuk upsert
dengan row alias). Setup lokal yang sudah berjalan memakai Python 3.12.6 dan
MySQL 8.0.46. Git dibutuhkan untuk version control. Node/npm tidak dibutuhkan
untuk menjalankan backend.

Dari root proyek di PowerShell:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .\collector\.env.example .\collector\.env
Copy-Item .\api\.env.example .\api\.env
```

Isi kedua file `.env` secara privat di VS Code. Buat database dengan
`sql/schema.sql`, lalu buat akun MySQL secara terpisah. Collector sebaiknya
memakai akun khusus dengan hak SELECT/INSERT/UPDATE, dan API memakai akun
SELECT saja sebelum dibuka ke luar mesin lokal. Pengujian lokal saat ini masih
memakai akun database collector untuk API.

File contoh hanya berisi placeholder. File itu tidak membuat akun MySQL dan
tidak berisi bearer token yang bisa dipakai. Buat token acak baru secara
privat untuk setiap instalasi baru. Instalasi yang sudah ada sebaiknya tetap
memakai file `.env` yang sudah berjalan.

Sebelum membuat database baru, pastikan `fundamentals.period_end` di
`sql/schema.sql` dideklarasikan `DATE NOT NULL`, karena kolom ini bagian dari
primary key. Add-on Stage 1 tidak mengubah file skema yang sudah ada. Skrip
dengan `CREATE TABLE IF NOT EXISTS` juga tidak memigrasi tabel yang sudah ada.

Client MySQL di Windows biasanya ada di:

```powershell
& 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe' -u root -p
```

Di prompt MySQL, jalankan `SOURCE` dengan path absolut ke file skema, memakai
garis miring biasa (`/`). Setup database tidak perlu diulang kalau melanjutkan
instalasi Stage 0 yang sudah terverifikasi.

## Menjalankan setelah membuka VS Code lagi

Buka terminal di root proyek. Aktivasi `.venv` tidak wajib karena perintah di
bawah langsung memanggil Python di dalamnya.

Jalankan collector sekali setiap kali ingin mengambil data:

```powershell
.\.venv\Scripts\python.exe .\collector\sync_yahoo.py
```

Untuk mengecek satu simbol saja, tambahkan `--ticker BBCA.JK`.

Impor bar harian beberapa tahun untuk simbol yang aktif:

```powershell
.\.venv\Scripts\python.exe .\collector\sync_yahoo.py --history-from 2021-01-01
```

Perintah ini hanya menulis bar `1d` dan tidak mengubah kuotasi terbaru. Untuk
memperbarui, jalankan perintah yang sama lagi: setiap kali jalan, seluruh
rentang yang tersimpan dibaca ulang, karena stock split dan dividen mengubah
harga lama di Yahoo. Bar hari ini baru masuk setelah pukul 17.00 WIB. Log
menghitung baris yang tidak lengkap dan baris tersimpan yang tidak lagi
dikirim Yahoo, serta mencantumkan tanggal saat simbol lain dalam proses yang
sama diperdagangkan tetapi simbol ini tidak. Nilai yang hilang tidak diisi.

Jalankan API di terminal yang dibiarkan terbuka:

```powershell
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir .\api --env-file .\api\.env --host 127.0.0.1 --port 8000
```

Di terminal lain, masih di root proyek:

```powershell
.\.venv\Scripts\python.exe .\scripts\check_api.py --min-quotes 6
```

`Ctrl+C` menghentikan Uvicorn. Error 404 untuk `/favicon.ico` dari browser
tidak berhubungan dengan kesehatan API. Menjalankan Uvicorn tidak menjadwalkan
collector; data hanya berubah kalau collector berhasil dijalankan.

## API

| Endpoint | Autentikasi | Hasil |
| --- | --- | --- |
| `GET /health` | Tidak ada | Status koneksi MySQL, jumlah kuotasi, waktu server, dan waktu fetch terakhir. |
| `GET /v1/quotes` | Bearer token | Baris kuotasi yang tersimpan; bisa difilter ticker dan limit. |
| `GET /v1/bars?ticker=BBCA.JK` | Bearer token | Bar OHLCV yang tersimpan, urut kronologis. |
| `GET /v1/fundamentals?ticker=BBCA.JK` | Bearer token | Metrik fundamental yang tersimpan, kalau tabelnya sudah diisi terpisah. |
| `GET /v1/sync-status` | Bearer token | Log collector terbaru. |

`market_time` adalah waktu observasi dari sumber data, sedangkan `fetched_at`
adalah waktu pengambilan. Keduanya dikembalikan dalam UTC. Collector tidak
mengisi tabel fundamental, tidak menghitung skor riset, dan tidak melatih
model prediksi.

## Verifikasi dan dependensi

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe -m pytest -q
```

Tes memakai respons sumber buatan dan pembacaan database API yang di-mock.
Pengecekan API yang sedang berjalan di atas tetap menjadi tes integrasi lokal
yang terpisah. Upsert SQL juga harus dicek langsung ke MySQL setiap kali SQL
aplikasi berubah.

File requirements menentukan rentang versi yang kompatibel. Setelah verifikasi
di Windows berhasil, `scripts/freeze_environment.py` menulis snapshot versi
untuk platform itu, misalnya `requirements-windows-py312.lock.txt`. Commit
file tersebut sebagai referensi. Isinya semua paket yang terinstal, termasuk
yang mungkin tersisa dari development sebelumnya. File ini bukan lock lintas
platform dan tidak menjamin paket yang sama masih tersedia nanti.

## Arah proyek

Stage 0 dan 1 sudah selesai. Urutan berikutnya **4 → 5 → (2 + 6) → 3 → 7**.
Lihat [roadmap](docs/roadmap.md). Memasukkan UI yang sudah ada hanya merapikan
source; stage UI dan prediksi belum selesai karenanya. Menerbitkan source dan
meng-hosting website adalah dua langkah berbeda. GitHub Pages bisa melayani
dashboard statis nantinya, tetapi tidak menjalankan API Python atau server
MySQL ini.

Kredensial asli, ekspor database, unduhan mentah, dan file model lokal harus
tetap di luar Git. Merilis data pasar ke publik juga butuh pengecekan izin
penggunaan dari sumbernya; bisa mengakses data belum berarti boleh
menyebarkannya.

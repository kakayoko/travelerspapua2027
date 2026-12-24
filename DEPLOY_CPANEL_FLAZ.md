# Panduan Deploy travelespapua.com ke Flaz Cloud Hosting (cPanel) via GitHub

## 1. Versi Teknologi yang Sesuai di Flaz Cloud
Flaz Cloud Hosting menggunakan **CloudLinux + cPanel + Node.js Selector (Phusion Passenger)**:
- **Node.js**: pilih **22.x** (disarankan, sesuai workspace saat ini) atau **20.x LTS** (minimum `>=20.19.0` untuk Vite 8).
- **Frontend**: React 19, Vite 8, Tailwind CSS v4, TypeScript.
- **Backend**: Express 4 (dibundel ke `dist/server.mjs`), peluncur cPanel `app.cjs`.
- **Database & Dokumen**: `data/store.json` (otomatis dibuat), `data/private_uploads/` (privat KTP/Visa & bukti transfer), `public/uploads/` (foto katalog).

## 2. Setup Awal Sekali Saja di Flaz Cloud cPanel
1. Klik tombol **GitHub** di AI Studio untuk push kode ke repositori GitHub (disarankan **Private**).
2. Di cPanel Flaz Cloud, buka **Git™ Version Control → Create**:
   - **Clone URL**: URL repo GitHub Anda (pakai SSH jika Private).
   - **Repository Path**: `/home/USERNAME_CPANEL/travelespapua` *(jangan di dalam `public_html`)*.
   - **Repository Name**: `travelespapua`.
3. Buka **Setup Node.js App → Create Application**:
   - **Node.js version**: `22.x` (atau `20.x`)
   - **Application mode**: `Production`
   - **Application root**: `travelespapua`
   - **Application URL**: domain Anda (misal `travelespapua.com`)
   - **Application startup file**: `app.cjs`
   - **Environment variables**:
     - `NODE_ENV` = `production`
     - `ADMIN_PASSWORD` = *(kata sandi admin kuat pilihan Anda)*
4. Klik **Run NPM Install**, lalu di **Git™ Version Control** klik **Manage → Pull or Deploy → Deploy HEAD Commit**.
   File `.cpanel.yml` akan otomatis:
   - Membuat folder `data/private_uploads`, `public/uploads`, dan `tmp`
   - Menjalankan `npm install --include=dev`
   - Menjalankan `npm run build`
   - Merestart aplikasi (`touch tmp/restart.txt`)

## 3. Cara Update Fitur Berikutnya (2 Pilihan Mudah)

### Pilihan A — Paling Sederhana (Klik di cPanel)
1. Push update ke GitHub (dari tombol **GitHub** di AI Studio, atau di komputer lokal jalankan `npm run git:save`).
2. Di cPanel → **Git™ Version Control → Manage → Pull or Deploy**:
   - Klik **Update from Remote**
   - Klik **Deploy HEAD Commit**
   *(Selesai! Build & restart berjalan otomatis lewat `.cpanel.yml`.)*

### Pilihan B — 100% Otomatis (Push GitHub langsung live di Flaz Cloud)
Tambahkan Secrets berikut di GitHub → **Settings → Secrets and variables → Actions → New repository secret**:
- `CPANEL_HOST`: hostname/IP server cPanel Flaz Cloud Anda
- `CPANEL_USER`: username cPanel Anda
- `CPANEL_SSH_KEY`: private SSH key yang public key-nya sudah diotorisasi di **cPanel → Security → SSH Access**
- `CPANEL_PORT`: port SSH (opsional, default `22`)
- `CPANEL_APP_DIR`: nama folder aplikasi (opsional, default `travelespapua`)

Setelah Secrets diisi, setiap push ke branch `main` otomatis dites, di-build, di-pull ke Flaz Cloud, dan di-restart via `.github/workflows/deploy-cpanel.yml`.

## 4. Data yang Selalu Aman Saat Update
File berikut diabaikan oleh `.gitignore` sehingga tidak pernah tertimpa saat `git pull` atau dikirim ke GitHub:
- `.env`
- `data/store.json`
- `data/private_uploads/*`
- `public/uploads/*`

<p align="center">
  <img src="docs/images/banner.webp" alt="SewaKit: sewa alat praktikum dan kegiatan kampus, tanpa harus beli baru" width="100%">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-57554F?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16">
  <img src="https://img.shields.io/badge/Laravel-13-C83E2B?style=flat-square&logo=laravel&logoColor=white" alt="Laravel 13">
  <img src="https://img.shields.io/badge/PostgreSQL-16-1B4332?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 16">
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-57554F?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4">
  <img src="https://img.shields.io/badge/Docker-Compose-1B4332?style=flat-square&logo=docker&logoColor=white" alt="Docker Compose">
</p>

<p align="center">
  <a href="#tampilan">Tampilan</a> ·
  <a href="#alur-sewa">Alur sewa</a> ·
  <a href="#menjalankan-project">Menjalankan project</a> ·
  <a href="#tim-dan-pembagian-fitur">Tim</a> ·
  <a href="#panduan-git-tim">Panduan Git</a>
</p>

**SewaKit** adalah aplikasi web untuk sewa-menyewa alat penunjang kuliah antar-mahasiswa dalam satu kampus: perangkat IoT, elektronika, komputer, multimedia, perlengkapan akademik, dan perlengkapan kegiatan.

| Sebagai penyewa | Sebagai pemilik | Sebagai admin |
| :--- | :--- | :--- |
| Cari alat dan cek jadwal kosong | Kelola barang dan paket | Kelola kategori barang |
| Ajukan sewa, bayar, atau batalkan | Setujui atau tolak pengajuan | Pantau dashboard |
| Cek kondisi barang saat diambil | Cek kondisi barang saat kembali | Putuskan sengketa deposit |
| Beri rating dan ulasan | Terima hasil sewa dan tarik saldo | Blokir akun bermasalah |

> [!NOTE]
> Semua fitur sudah tersambung ke backend. Data contoh hanya tampil di Katalog saat backend mati, dan di Serah Terima saat belum masuk atau backend mati.

## Tampilan

| Beranda | Katalog |
| :---: | :---: |
| <img src="docs/images/beranda.jpg" alt="Halaman beranda SewaKit"> | <img src="docs/images/katalog.jpg" alt="Halaman katalog dengan pencarian dan filter"> |
| **Detail barang** | **Serah terima** |
| <img src="docs/images/detail-barang.jpg" alt="Halaman detail barang dengan rincian biaya"> | <img src="docs/images/serah-terima.jpg" alt="Halaman serah terima dengan perbandingan kondisi barang"> |

## Alur sewa

```mermaid
flowchart TB
    A[Pengajuan] -->|pemilik setuju| B[Menunggu bayar]
    B -->|lunas| C[Siap COD]
    C -->|kode cocok| D[Disewa]
    D -->|barang kembali| E[Cek pengembalian]
    E -->|penyewa setuju| F([Selesai])
    E -->|penyewa keberatan| G[Sengketa]
    G -->|keputusan admin| F
    A -.->|pemilik menolak| X([Ditolak])
    B -.->|lewat batas bayar| Y([Batal])
    C -.->|dibatalkan| Y
    C -.->|dilaporkan tidak datang| L[Laporan]
    L -.->|24 jam tanpa bantahan, atau diputuskan admin| Y

    classDef selesai fill:#1b4332,stroke:#1b4332,color:#ffffff
    classDef batal fill:#c83e2b,stroke:#c83e2b,color:#ffffff
    class F selesai
    class X,Y batal
```

Supaya uang tidak tertahan, tahap yang tidak ditanggapi selesai otomatis:

| Keadaan | Batas | Hasil |
| :--- | :--- | :--- |
| Laporan tidak hadir tidak dibantah | 24 jam | Laporan dianggap benar |
| Sudah bayar, tetapi tidak ada COD | 24 jam sejak waktu COD | Uang kembali penuh ke penyewa; ke admin kalau penyewa sudah mengecek barang |
| Penyewa mencatat barang kembali, pemilik diam | 72 jam | Selesai tanpa denda kerusakan |
| Penyewa tidak menanggapi hasil pengecekan | 48 jam | Hasil pengecekan dianggap disetujui |
| Barang tidak ada kabar setelah batas sewa | 14 hari | Diserahkan ke admin |

Kalau pemilik menyangkal barang sudah kembali, penyewa bisa meminta admin yang memutuskan.

### Deposit dan denda

| Nilai barang | Deposit | Denda paling besar |
| :--- | :--- | :--- |
| Sampai Rp300.000 | Biasanya tanpa deposit, maksimal 50% nilai barang | Sebesar deposit, atau nilai barang kalau tanpa deposit |
| Di atas Rp300.000 | Ditentukan pemilik, maksimal 20% nilai barang | Sama |

Denda sewa tanpa deposit ditagih ke penyewa setelah sewa selesai. Sebelum lunas, penyewa tidak bisa menyewa lagi. Semua penyewa memverifikasi email kampus dulu; akun contoh sudah terverifikasi.

Kode serah terima hanya muncul di layar penyewa. Pemilik harus memintanya langsung saat bertemu, jadi kode itu menjadi bukti barang sudah diterima.

## Teknologi

```mermaid
flowchart LR
    U([Browser]) --> FE["Frontend<br/>Next.js + Tailwind CSS"]
    FE -->|REST API + token Sanctum| BE["Backend<br/>Laravel"]
    BE --> DB[("PostgreSQL 16")]
    BE --> MP["Mailpit<br/>email lokal"]
    BE -.-> XN["Xendit Sandbox<br/>pembayaran"]
    SC["Scheduler<br/>tugas otomatis"] --> DB
```

| Layanan | Alamat lokal |
| :--- | :--- |
| Frontend | `http://localhost:3000` |
| Backend API | `http://localhost:8000/api/health` |
| Mailpit (cek email) | `http://localhost:8025` |
| PostgreSQL | `localhost:5432` (DB `sewakit`, user `sewakit_user`, password `sewakit_password`) |

## Menjalankan project

### Dengan Docker (disarankan)

Nyalakan **Docker Desktop**, lalu:

```bash
git clone https://github.com/arazzki/SewaKit.git
cd SewaKit
docker compose up --build
```

Setelah semua layanan menyala, isi data contoh dari terminal lain:

```bash
docker compose exec backend php artisan db:seed
```

Buka `http://localhost:3000` dan masuk dengan akun contoh:

| Peran | Email | Password |
| :--- | :--- | :--- |
| Penyewa | `penyewa@sewakit.test` | `password123` |
| Pemilik | `pemilik@sewakit.test` | `password123` |
| Admin (tab Moderator) | `admin.sewakit@telkomuniversity.ac.id` | `password123` |

Admin juga butuh kode 6 angka yang dikirim ke email. Kode itu, dan tautan dari **Lupa kata sandi**, bisa dibaca di Mailpit: `http://localhost:8025`.

<details>
<summary><b>Muncul error <code>Class "Laravel\Sanctum\Sanctum" not found</code></b></summary>

Paket di container masih versi lama. Pasang ulang, lalu nyalakan lagi backend-nya:

```bash
docker compose exec backend composer install
docker compose restart backend
```

</details>

<details>
<summary><b>Mode demo: backend sering gagal membaca file (I/O error) di Windows</b></summary>

Jalankan backend dari kode yang disalin ke dalam image, bukan langsung dari folder laptop:

```bash
docker compose -f docker-compose.yml -f docker-compose.demo.yml up -d --build backend scheduler
```

Ulangi perintah itu setiap kali kode backend atau `backend/.env` berubah. Databasenya sama dengan mode biasa, tetapi foto yang diunggah disimpan terpisah.

</details>

<details>
<summary><b>Hanya mengerjakan tampilan, tanpa backend</b></summary>

Lewat Docker:

```bash
docker compose up --build frontend
```

Atau langsung dengan Node.js:

```bash
cd frontend
npm install
npm run dev
```

</details>

<details>
<summary><b>Menjalankan tes backend</b></summary>

```bash
docker compose exec backend php artisan test
```

</details>

## Struktur folder

```text
SewaKit/
├── backend/                # REST API Laravel
│   ├── app/                # Controller, model, dan aturan bisnis
│   ├── routes/api.php      # Daftar endpoint
│   └── tests/              # Tes otomatis
├── frontend/               # Aplikasi web Next.js
│   ├── src/app/            # Halaman per fitur
│   ├── src/components/     # Komponen bersama
│   └── public/             # Logo
├── docs/                   # Gambar README dan dokumen rencana
├── docker-compose.yml      # Menjalankan semua layanan
└── Laporan_Rancangan_Aplikasi_SewaKit.pdf
```

## Tim dan pembagian fitur

Tiap anggota memegang dua fitur dari tampilan sampai backend.

| Nama | NIM | Fitur |
| :--- | :---: | :--- |
| **Azriel Raihan Eldova Hartoto** | 103032400010 | (1) Login & Manajemen Akun<br>(2) Kategori & Dashboard Admin |
| **Triansyah Danishwara Ibrahim** | 103032400062 | (3) Kelola Barang & Paket<br>(4) Saldo & Penarikan Dana |
| **Rayvan Alifarlo Mahesworo** | 103032400087 | (5) Katalog & Pencarian<br>(6) Serah Terima & Pengembalian |
| **Muhammad Ariq Azzaki** | 103032400138 | (7) Pengajuan & Persetujuan Sewa<br>(8) Pembatalan & No-Show |
| **Muhammad Fiqri Habibi** | 103032400056 | (9) Pembayaran<br>(10) Deposit, Denda & Sengketa |
| **Muhamad Alwan Suryadi** | 103032400104 | (11) Rating & Ulasan<br>(12) Notifikasi & Pengingat |

## Panduan Git tim

Setiap fitur dikerjakan di branch terpisah, lalu masuk ke `main` lewat Pull Request.

**1. Buat branch dari `main` terbaru**

```bash
git checkout main
git pull origin main
git checkout -b feat/nama-fitur
```

**2. Simpan dan kirim pekerjaan**

```bash
git add .
git commit -m "feat: menyelesaikan tampilan halaman katalog barang"
git push -u origin feat/nama-fitur
```

**3. Buat Pull Request**

1. Buka repository di GitHub, lalu klik **Compare & pull request** ke `main`.
2. Isi template yang muncul: nomor fitur, PIC, daftar perubahan, dan screenshot.
3. Minta minimal 1 anggota tim me-*review* sebelum klik **Merge**.

<details>
<summary><b>Contoh nama branch per fitur</b></summary>

| Fitur | Branch | PIC |
| :---: | :--- | :--- |
| 1 | `feat/auth-dan-akun` | Azriel |
| 2 | `feat/kategori-dashboard-admin` | Azriel |
| 3 | `feat/kelola-barang-paket` | Triansyah |
| 4 | `feat/saldo-penarikan` | Triansyah |
| 5 | `feat/katalog-pencarian` | Rayvan |
| 6 | `feat/serah-terima-pengembalian` | Rayvan |
| 7 | `feat/pengajuan-persetujuan-sewa` | Ariq |
| 8 | `feat/pembatalan-noshow` | Ariq |
| 9 | `feat/pembayaran-xendit` | Fiqri |
| 10 | `feat/deposit-denda-sengketa` | Fiqri |
| 11 | `feat/rating-ulasan` | Alwan |
| 12 | `feat/notifikasi-pengingat` | Alwan |

</details>

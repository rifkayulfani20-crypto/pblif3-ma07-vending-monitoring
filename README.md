# Sistem Monitoring Vending Machine (PBL IF3 - MA07)

Aplikasi web untuk memantau penjualan mesin penjual makanan panas: dashboard KPI, riwayat transaksi,
laporan, dan dashboard revenue untuk owner. Data order, produk, dan stok diambil dari API tim Putra (PC9).

## Teknologi

- **Backend:** Node.js + Express (`server.js`), login memakai JWT, data akun/mesin cadangan di file JSON
- **Frontend:** React + Vite + Tailwind CSS + Chart.js (folder `frontend/`)
- **Sumber data:** API tim Putra (PC9). Kalau API tidak bisa dihubungi, web memakai data tersimpan atau data cadangan lokal.

## Cara menjalankan

Butuh Node.js 20 atau lebih baru. Buka **dua terminal**.

**Terminal 1 - server (folder root):**

```bash
npm install
cp .env.example .env     # lalu isi PC9_EMAIL, PC9_PASSWORD, dan JWT_SECRET (Windows: copy .env.example .env)
npm start
```

**Terminal 2 - tampilan (folder `frontend`):**

```bash
cd frontend
npm install
npm run dev
```

Buka alamat yang tampil di terminal 2 (biasanya http://localhost:5173) dan login memakai akun yang terdaftar.

## Akun dan hak akses

Web ini **tidak punya pendaftaran sendiri**. Akun hanya dibuat oleh orang yang berwenang.

**Role**

| Role | Akses |
|---|---|
| `owner` | Semua halaman monitoring + menu **Kelola User** |
| `pengelola` | Halaman monitoring saja (Dashboard, Data Mesin, Produk, Transaksi, Laporan, Revenue) |

**Siapa yang membuat akun?**

1. **Akun owner pertama** dibuat oleh tim pengembang langsung di file `users.json`. Password disimpan dalam bentuk hash bcrypt, bukan teks biasa.
2. **Akun berikutnya** dibuat oleh owner lewat menu **Kelola User** (tambah, ubah, nonaktifkan, hapus). Password minimal 8 karakter.

**Membuat hash password untuk akun owner di `users.json`:**

```bash
node -e "console.log(require('bcryptjs').hashSync('PasswordBaru123', 10))"
```

Salin hasilnya ke kolom `password`, lalu isi `username`, `nama`, `role` (`owner`), dan `aktif` (`true`).

**Aturan pengaman di server**

- Owner tidak bisa menghapus, menonaktifkan, atau mengubah role akunnya sendiri.
- Harus selalu ada minimal satu owner aktif.
- Sesi login berakhir otomatis setelah 30 menit.
- Semua data (mesin, produk, order) hanya bisa diambil setelah login.

## Pengaturan (`.env`)

| Variabel | Fungsi |
|---|---|
| `JWT_SECRET` | Kunci rahasia token login. **Isi dengan teks acak yang panjang.** Kalau kosong, sesi tidak valid setiap server dimulai ulang |
| `PC9_BASE_URL` | Alamat API Putra |
| `PC9_EMAIL`, `PC9_PASSWORD` | Akun login ke API Putra (server login otomatis dan mengambil token) |
| `PC9_TOKEN` | Opsional, token awal |
| `PRODUK_API_URL`, `MESIN_API_URL` | Opsional, bila alamat produk/mesin berbeda |

File `.env` berisi rahasia dan **tidak boleh di-upload** (pastikan `.env` ada di `.gitignore`). Gunakan `.env.example` sebagai contoh.

## Cara mengecek data sudah asli

Data mesin, produk, dan order hanya bisa diambil setelah login, jadi alamat API tidak bisa dibuka langsung dari browser.

1. Login ke web, lalu buka halaman **Data Mesin** atau **Produk**.
2. Tekan **F12**, buka tab **Network**, lalu cari permintaan `mesin`, `produk`, atau `orders`.
3. Data asli dari Putra punya `order_code` dan nama mesin seperti "Vending Machine Ptr". Kalau isinya "Gedung RTF Lantai 1" dan sejenisnya, itu data contoh (`transaksi.json`).

Kalau memakai data contoh, terminal server akan menulis penyebabnya (mis. `Login PC9 gagal (HTTP 401)` berarti email/password salah).

## Rumus KPI (satu sumber: `frontend/src/kpi.js`)

| KPI | Rumus |
|---|---|
| Total Transaksi | sukses + gagal (refund tidak dihitung) |
| Revenue | total sukses - total refund |
| Success Rate | sukses / (sukses + gagal) |
| AOV | total sukses / jumlah transaksi sukses |

## Halaman

Dashboard, Data Mesin, Produk, Transaksi, Laporan, Revenue (Executive), dan Kelola User (khusus owner).
Data diperbarui otomatis tiap 30 detik. Transaksi uji bisa dipisahkan lewat kotak "Sertakan data simulasi".

## Struktur folder

```
server.js            server Express (login, proxy ke API Putra, data cadangan)
users.json           akun login (password di-hash dengan bcrypt)
data.json            data mesin cadangan
transaksi.json       transaksi contoh (cadangan)
produk.json          produk contoh (cadangan)
postman/             koleksi Postman API Putra
frontend/            aplikasi React
```
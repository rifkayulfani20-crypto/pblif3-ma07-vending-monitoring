require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const app = express();
const PORT = process.env.PORT || 3000;

// Sesi login dianggap kedaluwarsa setelah 30 menit (NFR-03: session timeout otomatis)
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;

// CORS: hanya alamat tampilan (frontend) yang boleh memanggil server ini.
// Ubah lewat .env: FRONTEND_URL=https://alamat-web-kalian (boleh lebih dari satu, pisahkan koma)
const FRONTEND_URLS = (process.env.FRONTEND_URL || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((u) => u.trim())
  .filter(Boolean);
app.use(cors({ origin: FRONTEND_URLS }));
app.use(express.json());

// Tampilan web (HTML/CSS/JS) ada di folder public. Hanya folder ini yang dibuka ke publik,
// supaya .env, users.json, dan file server tidak bisa diunduh lewat browser.
app.use(express.static(path.join(__dirname, 'public')));

const file = (nama) => path.join(__dirname, nama);
const bacaJSON = (nama) => JSON.parse(fs.readFileSync(file(nama), 'utf-8'));

app.get('/', (req, res) => {
  res.send('Server monitoring vending machine aktif!');
});

// ---- Autentikasi (JWT) ----
// Rahasia JWT sebaiknya diisi lewat .env (JWT_SECRET). Kalau kosong, dibuat acak tiap server start
// (aman, tapi semua orang harus login ulang setiap server dimulai ulang).
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.JWT_SECRET) console.warn('JWT_SECRET belum diisi di .env: memakai rahasia acak sementara.');
const ROLE_VALID = ['owner', 'pengelola'];

const bacaUsers = () => bacaJSON('users.json').users;
// Tulis lewat file sementara lalu di-rename, supaya users.json tidak rusak kalau proses terhenti di tengah
function simpanUsers(users) {
  const tmp = file('users.json.tmp');
  fs.writeFileSync(tmp, JSON.stringify({ users }, null, 2));
  fs.renameSync(tmp, file('users.json'));
}
// Jangan pernah kirim hash password ke frontend
const publik = ({ password, ...u }) => ({ ...u, aktif: u.aktif !== false });
const adaOwnerAktif = (users) => users.some((u) => u.role === 'owner' && u.aktif !== false);

// Batasi percobaan login: maksimal 10 kali SALAH per 15 menit per alamat IP.
// Login yang berhasil tidak dihitung.
const batasLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) =>
    res.status(429).json({ success: false, message: 'Terlalu banyak percobaan login. Coba lagi dalam 15 menit.' }),
});

app.post('/api/login', batasLogin, (req, res) => {
  const { username, password } = req.body;

  // FR-02: validasi input dasar sebelum cek kredensial
  if (!username || !password) {
    return res.status(400).json({ success: false, message: 'Username dan password wajib diisi' });
  }

  const user = bacaUsers().find((u) => u.username === username);

  // FR-02: pesan kesalahan jika username/password salah (akun nonaktif diperlakukan sama)
  if (!user || user.aktif === false || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ success: false, message: 'Username atau password salah' });
  }

  const token = jwt.sign({ username: user.username }, JWT_SECRET, {
    expiresIn: Math.floor(SESSION_TIMEOUT_MS / 1000),
  });

  res.json({
    success: true,
    token,
    username: user.username,
    nama: user.nama,
    role: user.role,
    loginAt: Date.now(),
    sessionTimeoutMs: SESSION_TIMEOUT_MS,
  });
});

// Middleware: wajib login. Status akun dibaca ulang dari users.json di setiap request,
// jadi akun yang dihapus/dinonaktifkan/diturunkan perannya langsung kehilangan akses.
function wajibLogin(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!token) return res.status(401).json({ success: false, message: 'Harus login' });
  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch {
    return res.status(401).json({ success: false, message: 'Sesi tidak valid atau sudah kedaluwarsa' });
  }
  const u = bacaUsers().find((x) => x.username === payload.username);
  if (!u || u.aktif === false) {
    return res.status(401).json({ success: false, message: 'Akun tidak aktif atau tidak ditemukan' });
  }
  req.user = { username: u.username, nama: u.nama, role: u.role };
  next();
}

function wajibOwner(req, res, next) {
  if (req.user.role !== 'owner') {
    return res.status(403).json({ success: false, message: 'Hanya owner yang boleh mengelola user' });
  }
  next();
}

const galat = (res, status, message) => res.status(status).json({ success: false, message });
const cekPassword = (p) => typeof p === 'string' && p.length >= 8;

// ---- Kelola User (hanya owner) ----
const kelolaUser = [wajibLogin, wajibOwner];

// Lihat daftar user
app.get('/api/users', kelolaUser, (req, res) => {
  res.json({ users: bacaUsers().map(publik) });
});

// Tambah user (password di-hash di server)
app.post('/api/users', kelolaUser, (req, res) => {
  const username = String(req.body.username || '').trim();
  const nama = String(req.body.nama || '').trim();
  const { password, role } = req.body;

  if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username)) {
    return galat(res, 400, 'Username 3-30 karakter: huruf, angka, titik, strip, atau garis bawah');
  }
  if (!nama) return galat(res, 400, 'Nama wajib diisi');
  if (!cekPassword(password)) return galat(res, 400, 'Password minimal 8 karakter');
  if (!ROLE_VALID.includes(role)) return galat(res, 400, 'Role harus owner atau pengelola');

  const users = bacaUsers();
  if (users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
    return galat(res, 409, 'Username sudah dipakai');
  }
  const baru = { username, password: bcrypt.hashSync(password, 10), nama, role, aktif: true };
  users.push(baru);
  simpanUsers(users);
  res.status(201).json({ success: true, user: publik(baru) });
});

// Ubah nama / password / role / status aktif
app.put('/api/users/:username', kelolaUser, (req, res) => {
  const users = bacaUsers();
  const target = users.find((u) => u.username === req.params.username);
  if (!target) return galat(res, 404, 'User tidak ditemukan');

  const { nama, password, role, aktif } = req.body;
  const diri = target.username === req.user.username;

  if (nama !== undefined) {
    if (!String(nama).trim()) return galat(res, 400, 'Nama tidak boleh kosong');
    target.nama = String(nama).trim();
  }
  if (password !== undefined && password !== '') {
    if (!cekPassword(password)) return galat(res, 400, 'Password minimal 8 karakter');
    target.password = bcrypt.hashSync(password, 10);
  }
  if (role !== undefined) {
    if (!ROLE_VALID.includes(role)) return galat(res, 400, 'Role harus owner atau pengelola');
    if (diri && role !== target.role) return galat(res, 409, 'Tidak boleh mengubah role akun sendiri');
    target.role = role;
  }
  if (aktif !== undefined) {
    if (diri && aktif === false) return galat(res, 409, 'Tidak boleh menonaktifkan akun sendiri');
    target.aktif = aktif !== false;
  }
  // Jaga-jaga: harus selalu ada minimal satu owner aktif
  if (!adaOwnerAktif(users)) return galat(res, 409, 'Harus ada minimal satu owner aktif');

  simpanUsers(users);
  res.json({ success: true, user: publik(target) });
});

// Hapus user
app.delete('/api/users/:username', kelolaUser, (req, res) => {
  const users = bacaUsers();
  const target = users.find((u) => u.username === req.params.username);
  if (!target) return galat(res, 404, 'User tidak ditemukan');
  if (target.username === req.user.username) {
    return galat(res, 409, 'Owner tidak boleh menghapus akunnya sendiri');
  }
  const sisa = users.filter((u) => u !== target);
  if (!adaOwnerAktif(sisa)) return galat(res, 409, 'Tidak boleh menghapus owner terakhir');

  simpanUsers(sisa);
  res.json({ success: true });
});

// Tanggal lokal (YYYY-MM-DD), bukan UTC, supaya tidak mundur sehari di WIB
function formatTanggalLokal(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Mengubah offset "hariKe" (0 = hari ini, 1 = kemarin, dst) jadi tanggal aktual (YYYY-MM-DD).
// Dipakai supaya data transaksi contoh selalu relevan dengan "hari berjalan" (FR-03),
// tidak peduli kapan project ini dijalankan/didemokan.
function tanggalDariHariKe(hariKe) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - hariKe);
  return formatTanggalLokal(d);
}

// Endpoint lama (tetap dipertahankan)
app.get('/api/transaksi', wajibLogin, (req, res) => {
  const data = bacaJSON('transaksi.json');
  const transaksi = data.transaksi.map((t) => ({
    ...t,
    tanggal: tanggalDariHariKe(t.hariKe),
  }));
  res.json({ transaksi });
});

// ---- Koneksi ke API tim PC9 (Vercel): login otomatis + token ----
// Isi lewat file .env: PC9_EMAIL & PC9_PASSWORD (untuk order). Produk tidak butuh login.
const PC9_BASE_URL = process.env.PC9_BASE_URL || 'https://vending-machines-rust.vercel.app';
const PC9_EMAIL = process.env.PC9_EMAIL || '';
const PC9_PASSWORD = process.env.PC9_PASSWORD || '';
// API produk PC9: dicoba dengan token (login otomatis), lalu tanpa token. Boleh diganti lewat .env bila alamatnya berubah.
const PRODUK_API_URL = process.env.PRODUK_API_URL || `${PC9_BASE_URL}/api/v1/products`;
// Token awal boleh diisi lewat .env (PC9_TOKEN). Kalau kosong/ditolak, server login sendiri.
let tokenPC9 = process.env.PC9_TOKEN || '';

async function loginPC9() {
  const r = await fetch(`${PC9_BASE_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email: PC9_EMAIL, password: PC9_PASSWORD }),
  });
  if (!r.ok) throw new Error(`Login PC9 gagal (HTTP ${r.status})`);
  const json = await r.json();
  // API PC9 mengirim token di "access_token" (level atas); bentuk lain tetap didukung
  tokenPC9 = json.access_token || json.data?.token || json.token || '';
  if (!tokenPC9) throw new Error('Token tidak ditemukan di response login PC9');
}

// Ambil data dari API PC9. Kalau token kosong/ditolak (401), login lalu ulangi sekali.
async function ambilDariPC9(url) {
  const minta = () =>
    fetch(url, { headers: { Accept: 'application/json', Authorization: `Bearer ${tokenPC9}` } });
  if (!tokenPC9) await loginPC9();
  let r = await minta();
  if (r.status === 401) {
    await loginPC9();
    r = await minta();
  }
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

// API PC9 terbagi per halaman (10 data/halaman): ikuti next_page_url sampai habis
async function ambilSemuaDariPC9(urlAwal) {
  const semua = [];
  let url = urlAwal;
  for (let i = 0; url && i < 50; i += 1) { // batas 50 halaman supaya tidak berputar tanpa henti
    const json = await ambilDariPC9(url);
    const isi = Array.isArray(json) ? json : json.data ?? json.orders ?? json.products;
    if (Array.isArray(isi)) {
      semua.push(...isi);
      break;
    }
    semua.push(...(isi?.data || []));
    url = isi?.next_page_url || null;
  }
  return semua;
}

// Simpan hasil 25 detik supaya web (yang menyegarkan tiap 30 detik) tidak membebani API
let cacheOrder = { waktu: 0, data: null };
const CACHE_ORDER_MS = 25 * 1000;

// Order: dari API PC9 asli kalau .env diisi, kalau gagal/tidak diisi pakai data contoh (transaksi.json)
app.get('/api/v1/orders', wajibLogin, async (req, res) => {
  if (PC9_EMAIL) {
    if (cacheOrder.data && Date.now() - cacheOrder.waktu < CACHE_ORDER_MS) {
      return res.json({ data: cacheOrder.data });
    }
    try {
      const data = await ambilSemuaDariPC9(`${PC9_BASE_URL}/api/v1/orders`);
      cacheOrder = { waktu: Date.now(), data };
      return res.json({ data });
    } catch (err) {
      console.warn('API order PC9 gagal, memakai data contoh:', err.message);
    }
  }
  const data = bacaJSON('transaksi.json');
  const STATUS = { sukses: 'completed', gagal: 'failed', refund: 'refunded' };

  const orders = data.transaksi.map((t) => {
    const d = new Date();
    d.setHours(t.jam, 0, 0, 0);
    d.setDate(d.getDate() - t.hariKe);
    return {
      id: t.id,
      machine_name: t.mesin,
      product_name: t.produk,
      total_amount: t.harga,
      status: STATUS[t.status] || t.status,
      payment_method: t.metode,
      is_simulated: t.id % 4 === 0, // contoh saja supaya ada campuran data simulasi
      created_at: d.toISOString(),
    };
  });

  res.json({ data: orders });
});

// Samakan bentuk produk dari API luar dengan bentuk yang dipakai web: { id, nama, kategori, harga }
function normalisasiProduk(p, i) {
  const kat = p.kategori ?? p.category_name ?? p.category;
  return {
    id: p.id ?? p.product_id ?? i + 1,
    nama: p.nama ?? p.name ?? p.product_name ?? '-',
    kategori: kat && typeof kat === 'object' ? kat.name ?? kat.nama ?? '-' : kat ?? '-',
    harga: Number(p.harga ?? p.price ?? p.unit_price ?? 0),
  };
}

// API produk PC9 terbagi per halaman (10 produk/halaman): ikuti next_page_url sampai habis
async function ambilSemuaProduk(urlAwal) {
  const semua = [];
  let url = urlAwal;
  for (let i = 0; url && i < 20; i += 1) { // batas 20 halaman supaya tidak berputar tanpa henti
    const r = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const json = await r.json();
    const isi = Array.isArray(json) ? json : json.data ?? json.products ?? json.produk;
    if (Array.isArray(isi)) {
      semua.push(...isi);
      break;
    }
    semua.push(...(isi?.data || []));
    url = isi?.next_page_url || null;
  }
  return semua;
}

// Simpan hasil 60 detik supaya halaman tidak lambat (server Vercel kadang butuh beberapa detik)
let cacheProduk = { waktu: 0, data: null };
const CACHE_PRODUK_MS = 60 * 1000;

// Produk: dari API PC9; kalau gagal/kosong pakai produk.json
app.get('/api/produk', wajibLogin, async (req, res) => {
  if (cacheProduk.data && Date.now() - cacheProduk.waktu < CACHE_PRODUK_MS) {
    return res.json({ produk: cacheProduk.data });
  }
  try {
    // API produk bisa meminta login: pakai token dulu. Kalau gagal, coba tanpa token.
    let semua;
    try {
      semua = PC9_EMAIL ? await ambilSemuaDariPC9(PRODUK_API_URL) : await ambilSemuaProduk(PRODUK_API_URL);
    } catch (errToken) {
      if (!PC9_EMAIL) throw errToken;
      console.warn('Produk dengan token gagal, mencoba tanpa token:', errToken.message);
      semua = await ambilSemuaProduk(PRODUK_API_URL);
    }
    const list = semua.filter((p) => p.is_active !== false);
    if (list.length > 0) {
      cacheProduk = { waktu: Date.now(), data: list.map(normalisasiProduk) };
      return res.json({ produk: cacheProduk.data });
    }
  } catch (err) {
    console.warn('API produk PC9 gagal, memakai produk.json:', err.message);
  }
  res.json(bacaJSON('produk.json'));
});

// Mesin: dari API Putra (nama, kode, lokasi, status disamakan dengan bentuk yang dipakai web kita)
const STATUS_MESIN = {
  online: 'aktif', active: 'aktif', aktif: 'aktif',
  offline: 'nonaktif', inactive: 'nonaktif', nonaktif: 'nonaktif',
  maintenance: 'maintenance',
};

function normalisasiMesin(m, i) {
  return {
    id: m.id ?? i + 1,
    kode: m.machine_code ?? m.code ?? m.kode ?? `VM-${String(m.id ?? i + 1).padStart(3, '0')}`,
    nama: m.name ?? m.nama ?? `Mesin ${m.id}`,
    lokasi: m.location ?? m.lokasi ?? '-',
    status: STATUS_MESIN[String(m.status).toLowerCase()] || 'nonaktif',
  };
}

// Modul monitoring bersifat read-only: data mesin hanya dibaca, tidak diubah dari sini.
// Alamat daftar mesin di server Putra. Dicoba berurutan; bisa dipaksa lewat .env: MESIN_API_URL=...
const MESIN_API_URLS = process.env.MESIN_API_URL
  ? [process.env.MESIN_API_URL]
  : [`${PC9_BASE_URL}/api/v1/machines`, `${PC9_BASE_URL}/api/machines`];
let cacheMesin = { waktu: 0, data: null };
const CACHE_MESIN_MS = 60 * 1000;
let mesinGagalSejak = 0; // kalau semua alamat gagal, jangan dicoba lagi selama 5 menit (dan jangan menuliskan error berulang)
const JEDA_MESIN_GAGAL_MS = 5 * 60 * 1000;

app.get('/api/mesin', wajibLogin, async (req, res) => {
  if (PC9_EMAIL) {
    if (cacheMesin.data && Date.now() - cacheMesin.waktu < CACHE_MESIN_MS) {
      return res.json({ mesin: cacheMesin.data });
    }
    if (!mesinGagalSejak || Date.now() - mesinGagalSejak > JEDA_MESIN_GAGAL_MS) {
      const pesan = [];
      for (const url of MESIN_API_URLS) {
        try {
          const list = await ambilSemuaDariPC9(url);
          if (list.length > 0) {
            cacheMesin = { waktu: Date.now(), data: list.map(normalisasiMesin) };
            mesinGagalSejak = 0;
            return res.json({ mesin: cacheMesin.data });
          }
          pesan.push(`${url}: kosong`);
        } catch (err) {
          pesan.push(`${url}: ${err.message}`);
        }
      }
      mesinGagalSejak = Date.now();
      console.warn('API mesin PC9 gagal, mesin diambil dari data order. Detail:', pesan.join(' | '));
    }
    // Cadangan: mesin yang muncul di data order Putra
    if (!cacheOrder.data) {
      try {
        cacheOrder = { waktu: Date.now(), data: await ambilSemuaDariPC9(`${PC9_BASE_URL}/api/v1/orders`) };
      } catch { /* abaikan: lanjut ke data.json */ }
    }
    const dariOrder = new Map();
    (cacheOrder.data || []).forEach((o) => { if (o.machine) dariOrder.set(o.machine.id, o.machine); });
    if (dariOrder.size > 0) return res.json({ mesin: [...dariOrder.values()].map(normalisasiMesin) });
  }
  res.json(bacaJSON('data.json'));
});

app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});
import { CADANGAN_ORDER, CADANGAN_PRODUK, CADANGAN_INVENTORI } from './fallbackPC9';

export const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const PC9_URL = import.meta.env.VITE_PC9_URL || '';
export const ORDERS_BASE_URL = import.meta.env.VITE_ORDERS_URL || PC9_URL || BASE_URL;
export const PRODUK_BASE_URL = import.meta.env.VITE_PRODUK_URL || PC9_URL; // kosong = pakai server sendiri

const ORDERS_PATH = '/api/v1/orders';
const PRODUK_PATH = '/api/v1/products';

const pad = (n) => String(n).padStart(2, '0');

// Tanggal lokal (YYYY-MM-DD), bukan UTC, supaya tidak mundur sehari di WIB
export function tanggalLokal(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Kunci memakai huruf kecil: status dari API (mis. "COMPLETED") diubah ke huruf kecil dulu.
const STATUS_MAP = {
  completed: 'sukses',
  paid: 'sukses',
  success: 'sukses',
  failed: 'gagal',
  cancelled: 'gagal',
  canceled: 'gagal',
  expired: 'gagal',
  refunded: 'refund',
};

// Terjemahkan bentuk order PC9 -> bentuk yang dipakai halaman kita.
// Dibuat toleran: database PC9 memakai kolom "total_price", sedangkan nama produk,
// nama mesin, dan metode bayar ada di tabel lain, jadi dicek beberapa kemungkinan nama.
// Gabungkan nama produk dari order_items, mis. "Nasi Goreng ×2".
// Order tanpa item (data uji pc9) menghasilkan "-".
function namaProduk(items) {
  const hitung = {};
  items.forEach((it) => {
    const nama = it.product?.name || it.product_name;
    if (nama) hitung[nama] = (hitung[nama] || 0) + (Number(it.quantity) || 1);
  });
  const daftar = Object.entries(hitung).map(([n, q]) => (q > 1 ? `${n} ×${q}` : n));
  return daftar.length ? daftar.join(', ') : '-';
}

// Label mesin yang unik: nama + lokasi, mis. "Vending Machine Ptr (TA 125)".
// Dibutuhkan karena beberapa mesin bisa punya nama yang sama.
export function labelMesin(nama, lokasi) {
  return lokasi && lokasi !== '-' ? `${nama} (${lokasi})` : nama;
}

export function normalisasiOrder(o) {
  const d = new Date(o.created_at);
  const items = o.order_items || o.items || [];
  const bayar = o.payments?.[0] || o.payment || null; // pc9 mengirim "payments" berupa array
  return {
    id: o.id,
    mesin: labelMesin(o.machine_name || o.machine?.name || `Mesin ${o.machine_id ?? '-'}`, o.machine?.location),
    produk: o.product_name || namaProduk(items),
    harga: Number(o.total_amount ?? o.total_price ?? 0),
    status: STATUS_MAP[String(o.status).toLowerCase()] || String(o.status).toLowerCase(),
    // pc9 menulis "qris" dan "QRIS" bercampur, jadi disamakan menjadi huruf besar
    metode: (o.payment_method || bayar?.payment_method || '-').toUpperCase(),
    simulasi: Boolean(o.is_simulated) || items.some((it) => it.product?.is_simulated),
    tanggal: tanggalLokal(d),
    jam: d.getHours(),
    waktu: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

// Terjemahkan bentuk produk PC9 -> bentuk yang dipakai halaman kita.
// Field asli PC9 (name, price, ...) tetap disertakan, ditambah nama versi Indonesia.
export function normalisasiProduk(p) {
  return {
    ...p,
    id: p.id,
    nama: p.name,
    harga: Number(p.price), // dari API berupa teks "15000.00"
    deskripsi: p.description || '',
    gambar: p.image || null,
    tersedia: Boolean(p.is_available),
    kategori_id: p.category_id,
  };
}

// Fungsi umum: ambil JSON dari backend.
// Token MA07 hanya dikirim ke server MA07 sendiri. Kalau dikirim ke server lain
// (PC9), header Authorization memicu pengecekan CORS tambahan yang bisa membuat
// request gagal, dan token kita tidak ada gunanya di sana.
async function ambilJSON(path, pesanGagal, base = BASE_URL, batasMs = 0) {
  const token = sessionStorage.getItem('token');
  const headers = { Accept: 'application/json' };
  if (token && base === BASE_URL) headers.Authorization = `Bearer ${token}`;

  // batasMs > 0: batalkan request kalau server tidak menjawab dalam waktu itu,
  // supaya halaman tidak menunggu lama saat server mati
  const kontrol = new AbortController();
  const timer = batasMs ? setTimeout(() => kontrol.abort(), batasMs) : null;

  let res;
  try {
    res = await fetch(base + path, { headers, signal: kontrol.signal });
  } catch {
    // Biasanya: server mati, tunnel berganti alamat, kelamaan, atau diblokir CORS
    throw new Error(`${pesanGagal}: server tidak bisa dihubungi`);
  } finally {
    if (timer) clearTimeout(timer);
  }
  // Sesi di server (JWT) habis: bersihkan sesi dan kembali ke halaman login
  if (res.status === 401 && base === BASE_URL && token) {
    sessionStorage.clear();
    window.location.assign('/login');
    throw new Error('Sesi berakhir, silakan login lagi');
  }
  if (!res.ok) throw new Error(`${pesanGagal} (${res.status})`);
  return res.json();
}

// ---- Tahan banting: tetap tampil walau server PC9 mati ----
// Urutan: (1) data langsung dari PC9, (2) hasil terakhir yang tersimpan di browser,
// (3) data bawaan dari fallbackPC9.js. Halaman bisa membaca statusPC9 untuk
// menampilkan keterangan, misalnya "Server PC9 tidak aktif, menampilkan data terakhir".
export const statusPC9 = { offline: false, sumber: 'live', waktu: null, pesan: '' };
const CACHE_PREFIX = 'pc9cache:';
const BATAS_WAKTU_PC9 = 3000; // tunggu maksimal 3 detik jawaban dari PC9
const JEDA_COBA_LAGI = 30000; // setelah gagal, 30 detik berikutnya langsung pakai cadangan
let matiSejak = 0;

async function ambilPC9(path, pesanGagal, base, dataCadangan) {
  const kunci = CACHE_PREFIX + path;
  // Kalau PC9 baru saja gagal, jangan menunggu lagi: langsung pakai cadangan
  const barusanGagal = statusPC9.offline && Date.now() - matiSejak < JEDA_COBA_LAGI;
  try {
    if (barusanGagal) throw new Error(statusPC9.pesan || `${pesanGagal}: server tidak bisa dihubungi`);
    const json = await ambilJSON(path, pesanGagal, base, BATAS_WAKTU_PC9);
    try {
      localStorage.setItem(kunci, JSON.stringify({ waktu: Date.now(), json }));
    } catch { /* penyimpanan penuh atau diblokir: abaikan */ }
    Object.assign(statusPC9, { offline: false, sumber: 'live', waktu: Date.now(), pesan: '' });
    matiSejak = 0;
    return json;
  } catch (err) {
    statusPC9.offline = true;
    statusPC9.pesan = err.message;
    if (!barusanGagal) matiSejak = Date.now();
    try {
      const simpan = JSON.parse(localStorage.getItem(kunci));
      if (simpan?.json) {
        statusPC9.sumber = 'cache';
        statusPC9.waktu = simpan.waktu;
        return simpan.json;
      }
    } catch { /* simpanan rusak: lanjut ke data bawaan */ }
    statusPC9.sumber = 'bawaan';
    statusPC9.waktu = null;
    return dataCadangan;
  }
}

// Server PC9 pakai jalur tahan banting; server MA07 sendiri tetap seperti biasa
function ambilData(path, pesanGagal, base, dataCadangan) {
  return base === BASE_URL
    ? ambilJSON(path, pesanGagal, base)
    : ambilPC9(path, pesanGagal, base, dataCadangan);
}

export async function getTransaksi() {
  const json = await ambilData(ORDERS_PATH, 'Gagal mengambil order', ORDERS_BASE_URL, CADANGAN_ORDER);
  const list = Array.isArray(json) ? json : json.data || [];
  return list.map(normalisasiOrder);
}

export async function getMesin() {
  const json = await ambilJSON('/api/mesin', 'Gagal mengambil data mesin');
  // label = nama + lokasi, sama dengan format yang dipakai pada transaksi
  return (json.mesin || []).map((m) => ({ ...m, label: labelMesin(m.nama, m.lokasi) }));
}

export async function getProduk() {
  // Produk dari server PC9 (bentuk: { success, message, data: [...] })
  if (PRODUK_BASE_URL) {
    const json = await ambilData(PRODUK_PATH, 'Gagal mengambil data produk', PRODUK_BASE_URL, CADANGAN_PRODUK);
    const list = Array.isArray(json) ? json : json.data || [];
    return list.map(normalisasiProduk);
  }
  // Cadangan: server MA07 sendiri
  const json = await ambilJSON('/api/produk', 'Gagal mengambil data produk');
  return json.produk || [];
}

// ---- Inventori (stok) dari server di Vercel (kelompok lain, BUKAN server PC9) ----
// Alamat bisa diganti lewat frontend/.env:
//   VITE_INVENTORI_URL=https://vending-machines-rust.vercel.app
//   VITE_INVENTORI_MACHINE_ID=3
//   VITE_INVENTORI_TOKEN=...   (isi hanya kalau API ternyata butuh token)
export const INVENTORI_BASE_URL =
  import.meta.env.VITE_INVENTORI_URL || 'https://vending-machines-rust.vercel.app';
export const ID_MESIN_INVENTORI = Number(import.meta.env.VITE_INVENTORI_MACHINE_ID) || 3;
const INVENTORI_PATH = '/api/v1/inventory';
const INVENTORI_TOKEN = import.meta.env.VITE_INVENTORI_TOKEN || '';
const BATAS_WAKTU_INVENTORI = 10000; // tunggu maksimal 10 detik (server PC9/Putra kadang lambat merespons)

// Status sumber data inventori (terpisah dari statusPC9)
export const statusInventori = { offline: false, sumber: 'live', waktu: null, pesan: '' };

// Terjemahkan satu baris inventori -> bentuk yang dipakai halaman kita
export function normalisasiInventori(r) {
  return {
    idSlot: r.slot?.id,
    kodeSlot: r.slot?.slot_code || '-',
    kapasitas: Number(r.slot?.capacity) || 0,
    produk: r.product?.name || '-',
    harga: Number(r.product?.price ?? 0),
    gambar: r.product?.image || null,
    stok: Number(r.current_qty ?? 0), // jumlah fisik di slot
    ditahan: Number(r.hold_qty ?? 0), // sedang dipesan / ditahan
    tersedia: Number(r.available_qty ?? 0), // stok - ditahan
    mesin: r.machine?.name || `Mesin ${r.machine?.id ?? '-'}`,
    statusMesin: r.machine?.status || '-',
  };
}

// Urutan: (1) langsung dari server, (2) simpanan terakhir di browser, (3) data bawaan
export async function getInventori(idMesin = ID_MESIN_INVENTORI) {
  const kunci = `${CACHE_PREFIX}inventori:${idMesin}`;
  const url = `${INVENTORI_BASE_URL}${INVENTORI_PATH}?machine_id=${idMesin}`;
  const kontrol = new AbortController();
  const timer = setTimeout(() => kontrol.abort(), BATAS_WAKTU_INVENTORI);

  try {
    const headers = { Accept: 'application/json' };
    if (INVENTORI_TOKEN) headers.Authorization = `Bearer ${INVENTORI_TOKEN}`;

    const res = await fetch(url, { headers, signal: kontrol.signal });
    if (!res.ok) throw new Error(`Gagal mengambil inventori (${res.status})`);
    const json = await res.json();

    try {
      localStorage.setItem(kunci, JSON.stringify({ waktu: Date.now(), json }));
    } catch { /* penyimpanan penuh atau diblokir: abaikan */ }
    Object.assign(statusInventori, { offline: false, sumber: 'live', waktu: Date.now(), pesan: '' });
    return (json.data || []).map(normalisasiInventori);
  } catch (err) {
    statusInventori.offline = true;
    statusInventori.pesan = err.name === 'AbortError' ? 'server tidak menjawab' : err.message;
    try {
      const simpan = JSON.parse(localStorage.getItem(kunci));
      if (simpan?.json) {
        statusInventori.sumber = 'cache';
        statusInventori.waktu = simpan.waktu;
        return (simpan.json.data || []).map(normalisasiInventori);
      }
    } catch { /* simpanan rusak: lanjut ke data bawaan */ }
    statusInventori.sumber = 'bawaan';
    statusInventori.waktu = null;
    // Data bawaan hanya untuk mesin nomor 3
    return idMesin === 3 ? CADANGAN_INVENTORI.data.map(normalisasiInventori) : [];
  } finally {
    clearTimeout(timer);
  }
}
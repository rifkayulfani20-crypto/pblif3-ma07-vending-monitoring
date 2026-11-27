'use strict';

const $ = (s) => document.querySelector(s);
const rp = (n) => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jumlah = (list) => list.reduce((t, o) => t + o.total, 0);

const STATUS_ORDER = { completed: 'sukses', success: 'sukses', paid: 'sukses', sukses: 'sukses', failed: 'gagal', cancelled: 'gagal', canceled: 'gagal', expired: 'gagal', gagal: 'gagal', refunded: 'refund', refund: 'refund' };
const LABEL = { sukses: 'Sukses', gagal: 'Gagal', refund: 'Refund', proses: 'Diproses', aktif: 'Aktif', nonaktif: 'Nonaktif', maintenance: 'Perawatan' };
const NAMA_HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

let sesi = null;
try { sesi = JSON.parse(sessionStorage.getItem('sesi')); } catch { sesi = null; }
const state = { mesin: [], produk: [], orders: [], tab: 'dashboard', periode: '7', status: 'semua', mesinFilter: 'semua', kategori: 'semua', ok: true };
let timer = null;

/* ---------- Tanggal ---------- */
const kunciHari = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const awalHari = (selisih = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - selisih); return d; };
const tglJam = (d) => d.toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

/* ---------- Sesi & login ---------- */
const sesiMasihBerlaku = () => sesi && Date.now() - sesi.loginAt < sesi.sessionTimeoutMs;

function keluar(pesan) {
  clearInterval(timer);
  sessionStorage.removeItem('sesi');
  sesi = null;
  $('#app').hidden = true;
  $('#login').hidden = false;
  $('#galat').textContent = pesan || '';
}

$('#form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#galat').textContent = '';
  try {
    const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: $('#u').value.trim(), password: $('#p').value }) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.message || 'Login gagal');
    sesi = j;
    sessionStorage.setItem('sesi', JSON.stringify(j));
    $('#p').value = '';
    mulai();
  } catch (err) {
    $('#galat').textContent = err.message === 'Failed to fetch' ? 'Server tidak bisa dihubungi. Pastikan "npm start" sudah berjalan.' : err.message;
  }
});

$('#keluar').addEventListener('click', () => keluar());
$('#nav').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (b) { state.tab = b.dataset.tab; tampil(); }
});
$('#isi').addEventListener('change', (e) => {
  const f = e.target.dataset.f;
  if (f) { state[f] = e.target.value; tampil(); }
});

/* ---------- Data ---------- */
function normalisasiOrder(o) {
  const status = STATUS_ORDER[String(o.status).toLowerCase()] || 'proses';
  return {
    id: o.order_code || o.id,
    mesin: o.machine_name || o.machine?.name || '-',
    produk: o.product_name || o.product?.name || o.items?.[0]?.product_name || '-',
    total: Number(o.total_amount ?? o.total ?? 0),
    metode: o.payment_method || '-',
    status,
    waktu: new Date(o.created_at),
  };
}

async function ambil(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

async function muatData() {
  try {
    const [m, p, o] = await Promise.all([ambil('/api/mesin'), ambil('/api/produk'), ambil('/api/v1/orders')]);
    state.mesin = m.mesin || [];
    state.produk = p.produk || [];
    state.orders = (o.data || []).map(normalisasiOrder).filter((x) => !isNaN(x.waktu)).sort((a, b) => b.waktu - a.waktu);
    state.ok = true;
    $('#diperbarui').textContent = 'Terakhir diperbarui ' + new Date().toLocaleTimeString('id-ID') + '.';
  } catch (err) {
    state.ok = false;
    $('#diperbarui').textContent = 'Gagal memuat data (' + err.message + ').';
  }
  tampil();
}

/* ---------- KPI (rumus sama dengan README) ---------- */
function hitungKPI(list) {
  const s = list.filter((o) => o.status === 'sukses');
  const g = list.filter((o) => o.status === 'gagal');
  const r = list.filter((o) => o.status === 'refund');
  const dasar = s.length + g.length;
  return {
    transaksi: dasar,
    sukses: s.length, gagal: g.length, refund: r.length,
    revenue: jumlah(s) - jumlah(r),
    rate: dasar ? (s.length / dasar) * 100 : 0,
    aov: s.length ? jumlah(s) / s.length : 0,
  };
}

function dalamPeriode(list) {
  if (state.periode === 'semua') return list;
  const batas = awalHari(state.periode === 'hari' ? 0 : 6);
  return list.filter((o) => o.waktu >= batas);
}

/* ---------- Tampilan ---------- */
const lencana = (k) => `<span class="lencana ${esc(k)}">${esc(LABEL[k] || k)}</span>`;
const pilihan = (nama, nilai, opsi) => `<select data-f="${nama}" aria-label="${nama}">${opsi.map(([v, t]) => `<option value="${esc(v)}"${v === nilai ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
const judul = (t, alat = '') => `<div class="judul-halaman"><h2>${t}</h2><div class="alat">${alat}</div></div>`;

function halDashboard() {
  const data = dalamPeriode(state.orders);
  const k = hitungKPI(data);
  const aktif = state.mesin.filter((m) => m.status === 'aktif').length;

  const hari = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = awalHari(i), kunci = kunciHari(d);
    const doHari = state.orders.filter((o) => kunciHari(o.waktu) === kunci);
    hari.push({ label: NAMA_HARI[d.getDay()], nilai: hitungKPI(doHari).revenue });
  }
  const maks = Math.max(...hari.map((h) => h.nilai), 1);

  const hitungProduk = {};
  data.filter((o) => o.status === 'sukses').forEach((o) => { hitungProduk[o.produk] = (hitungProduk[o.produk] || 0) + 1; });
  const top = Object.entries(hitungProduk).sort((a, b) => b[1] - a[1]).slice(0, 5);

  const habis = state.produk.filter((p) => p.tersedia === false).length;

  return `
    ${judul('Dashboard', pilihan('periode', state.periode, [['hari', 'Hari ini'], ['7', '7 hari terakhir'], ['semua', 'Semua data']]))}
    <div class="grid-kpi">
      <div class="kpi"><div class="ket">Revenue</div><div class="nilai">${rp(k.revenue)}</div><div class="ket">Penjualan sukses dikurangi refund</div></div>
      <div class="kpi"><div class="ket">Total transaksi</div><div class="nilai">${k.transaksi}</div><div class="ket">${k.sukses} sukses, ${k.gagal} gagal</div></div>
      <div class="kpi"><div class="ket">Tingkat keberhasilan</div><div class="nilai">${k.rate.toFixed(1)}%</div><div class="ket">${k.refund} refund (tidak dihitung)</div></div>
      <div class="kpi"><div class="ket">Rata-rata per transaksi</div><div class="nilai">${rp(k.aov)}</div><div class="ket">Dari transaksi sukses</div></div>
    </div>
    <div class="dua-kolom">
      <div class="kartu"><h3>Revenue 7 hari terakhir</h3>
        <div class="batang">${hari.map((h) => `<div><b>${h.nilai ? Math.round(h.nilai / 1000) + 'rb' : '-'}</b><i style="height:${(h.nilai / maks) * 100 * 0.78}%"></i>${h.label}</div>`).join('')}</div>
      </div>
      <div class="kartu"><h3>Kondisi mesin</h3>
        <p style="margin:0 0 6px"><strong>${aktif} dari ${state.mesin.length}</strong> mesin aktif</p>
        <ul class="daftar">${state.mesin.map((m) => `<li><span>${esc(m.nama)}</span>${lencana(m.status)}</li>`).join('') || '<li class="redup">Belum ada data mesin.</li>'}</ul>
        ${habis ? `<p class="redup" style="margin:12px 0 0">${habis} produk sedang habis.</p>` : ''}
      </div>
    </div>
    <div class="kartu"><h3>Menu terlaris</h3>
      <ul class="daftar">${top.map(([n, c]) => `<li><span>${esc(n)}</span><strong>${c} terjual</strong></li>`).join('') || '<li class="redup">Belum ada penjualan pada periode ini.</li>'}</ul>
    </div>`;
}

function halMesin() {
  return `${judul('Data Mesin')}
    <div class="grid-mesin">${state.mesin.map((m) => {
      const k = hitungKPI(state.orders.filter((o) => o.mesin === m.nama));
      return `<div class="kartu mesin"><h3>${esc(m.nama)}</h3><p class="redup">${esc(m.kode)} &middot; ${esc(m.lokasi)}</p><p>${lencana(m.status)}</p>
        <p>Revenue: <strong>${rp(k.revenue)}</strong></p><p class="redup">${k.sukses} sukses, ${k.gagal} gagal</p></div>`;
    }).join('') || '<div class="kosong">Belum ada data mesin.</div>'}</div>`;
}

function halProduk() {
  const kategori = [...new Set(state.produk.map((p) => p.kategori))];
  const list = state.produk.filter((p) => state.kategori === 'semua' || p.kategori === state.kategori);
  return `${judul('Produk', pilihan('kategori', state.kategori, [['semua', 'Semua kategori'], ...kategori.map((k) => [k, k])]))}
    <div class="tabel-bungkus"><table><thead><tr><th>Nama</th><th>Kategori</th><th class="angka">Harga</th><th>Stok</th></tr></thead><tbody>
    ${list.map((p) => `<tr><td>${esc(p.nama)}</td><td>${esc(p.kategori)}</td><td class="angka">${rp(p.harga)}</td><td>${p.tersedia === undefined ? '-' : p.tersedia ? '<span class="lencana tersedia">Tersedia</span>' : '<span class="lencana habis">Habis</span>'}</td></tr>`).join('')}
    </tbody></table>${list.length ? '' : '<div class="kosong">Tidak ada produk.</div>'}</div>`;
}

function halTransaksi() {
  const namaMesin = [...new Set(state.orders.map((o) => o.mesin))];
  const list = state.orders.filter((o) => (state.status === 'semua' || o.status === state.status) && (state.mesinFilter === 'semua' || o.mesin === state.mesinFilter));
  const alat = pilihan('status', state.status, [['semua', 'Semua status'], ['sukses', 'Sukses'], ['gagal', 'Gagal'], ['refund', 'Refund']])
    + pilihan('mesinFilter', state.mesinFilter, [['semua', 'Semua mesin'], ...namaMesin.map((n) => [n, n])]);
  return `${judul('Transaksi', alat)}
    <div class="tabel-bungkus"><table><thead><tr><th>Waktu</th><th>Mesin</th><th>Produk</th><th>Metode</th><th class="angka">Total</th><th>Status</th></tr></thead><tbody>
    ${list.slice(0, 200).map((o) => `<tr><td>${tglJam(o.waktu)}</td><td>${esc(o.mesin)}</td><td>${esc(o.produk)}</td><td>${esc(o.metode)}</td><td class="angka">${rp(o.total)}</td><td>${lencana(o.status)}</td></tr>`).join('')}
    </tbody></table>${list.length ? '' : '<div class="kosong">Tidak ada transaksi yang cocok.</div>'}</div>
    ${list.length > 200 ? `<p class="redup">Menampilkan 200 dari ${list.length} transaksi terbaru.</p>` : ''}`;
}

function tampil() {
  document.querySelectorAll('#nav button').forEach((b) => (b.dataset.tab === state.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  const aktifElemen = document.activeElement?.dataset?.f;
  const peringatan = state.ok ? '' : '<div class="peringatan">Server tidak bisa dihubungi. Pastikan <code>npm start</code> berjalan, lalu tunggu pembaruan berikutnya.</div>';
  const hal = { dashboard: halDashboard, mesin: halMesin, produk: halProduk, transaksi: halTransaksi }[state.tab];
  $('#isi').innerHTML = peringatan + hal();
  if (aktifElemen) $(`#isi [data-f="${aktifElemen}"]`)?.focus();
}

/* ---------- Mulai ---------- */
function mulai() {
  if (!sesiMasihBerlaku()) return keluar(sesi ? 'Sesi berakhir, silakan masuk lagi.' : '');
  $('#login').hidden = true;
  $('#app').hidden = false;
  $('#info-akun').textContent = `${sesi.nama} (${sesi.role})`;
  clearInterval(timer);
  muatData();
  timer = setInterval(() => (sesiMasihBerlaku() ? muatData() : keluar('Sesi berakhir, silakan masuk lagi.')), 30000);
}

if (sesiMasihBerlaku()) mulai(); else keluar();
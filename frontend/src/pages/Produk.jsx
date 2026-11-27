import { useMemo, useState } from 'react';
import { getProduk } from '../api';
import { useAutoRefresh } from '../useAutoRefresh';
import InfoPembaruan from '../components/InfoPembaruan';

const formatRupiah = (angka) => 'Rp' + angka.toLocaleString('id-ID');

// Kunci huruf kecil supaya "Makanan berat" / "Makanan Berat" sama-sama cocok
const warnaKategori = {
  'makanan berat': 'bg-blue-50 text-blue-600',
  'makanan ringan': 'bg-cyan-50 text-cyan-600',
  snack: 'bg-cyan-50 text-cyan-600',
};

function Produk() {
  // Data diperbarui otomatis (useAutoRefresh), konsisten dengan halaman lain
  const { data: produk, error, terakhir } = useAutoRefresh(getProduk);
  const [cari, setCari] = useState('');

  const produkTampil = useMemo(() => {
    const kataCari = cari.toLowerCase();
    return produk.filter(
      (p) =>
        (p.nama || '').toLowerCase().includes(kataCari) ||
        (p.kategori || '').toLowerCase().includes(kataCari)
    );
  }, [produk, cari]);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-sky-100 overflow-hidden">
      <div className="bg-gradient-to-r from-sky-500 to-blue-600 px-6 py-4 flex items-center gap-3">
        <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-white/20">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 7h-3V6a4 4 0 0 0-8 0v1H6a1 1 0 0 0-1 1v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8a1 1 0 0 0-1-1z" />
          </svg>
        </span>
        <h2 className="text-white font-bold">Daftar Produk</h2>
      </div>

      <div className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-sky-100 bg-sky-50/50">
        <div className="relative max-w-sm w-full">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
          </span>
          <input
            type="text"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari nama atau kategori produk..."
            className="w-full pl-10 pr-3.5 py-2.5 border border-sky-200 rounded-lg text-sm bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
          />
        </div>
        <InfoPembaruan terakhir={terakhir} />
      </div>

      {error && (
        <p className="m-5 bg-red-50 text-red-500 text-sm px-4 py-3 rounded-lg">
          Gagal memuat produk: {error}
        </p>
      )}

      <table className="w-full text-sm">
        <thead>
          <tr className="bg-sky-50 text-slate-500 text-left">
            <th className="px-6 py-3 font-semibold text-xs uppercase tracking-wide">Nama Produk</th>
            <th className="px-6 py-3 font-semibold text-xs uppercase tracking-wide">Kategori</th>
            <th className="px-6 py-3 font-semibold text-xs uppercase tracking-wide text-right">Harga</th>
          </tr>
        </thead>
        <tbody>
          {produkTampil.map((p) => (
            <tr key={p.id} className="border-t border-sky-100 hover:bg-sky-50 transition-colors">
              <td className="px-6 py-3.5 font-semibold text-slate-800">🍽️ {p.nama}</td>
              <td className="px-6 py-3.5">
                <span className={`text-[11px] font-bold px-3 py-1 rounded-full ${warnaKategori[String(p.kategori).toLowerCase()] || 'bg-slate-50 text-slate-500'}`}>
                  {p.kategori}
                </span>
              </td>
              <td className="px-6 py-3.5 text-right font-bold text-blue-600">{formatRupiah(p.harga)}</td>
            </tr>
          ))}
          {produkTampil.length === 0 && !error && (
            <tr>
              <td colSpan="3" className="px-6 py-10 text-center text-slate-400">
                {produk.length === 0 ? 'Belum ada produk' : 'Tidak ada produk yang cocok dengan pencarian'}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default Produk;
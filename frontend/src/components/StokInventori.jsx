import { getInventori, statusInventori } from '../api';
import { useAutoRefresh } from '../useAutoRefresh';

// Fungsi dibuat di luar komponen supaya referensinya tetap (tidak berubah tiap tampil)
const ambilStok = () => getInventori();

function formatRupiah(angka) {
  return 'Rp ' + angka.toLocaleString('id-ID');
}

// Tingkat stok per slot: Habis / Menipis (tersedia <= 40% kapasitas) / Aman
function tingkat(s) {
  if (s.tersedia <= 0) {
    return { label: 'Habis', bar: 'bg-red-500', chip: 'bg-red-50 text-red-500' };
  }
  if (s.kapasitas && s.tersedia / s.kapasitas <= 0.4) {
    return { label: 'Menipis', bar: 'bg-amber-500', chip: 'bg-amber-50 text-amber-600' };
  }
  return { label: 'Aman', bar: 'bg-emerald-500', chip: 'bg-emerald-50 text-emerald-600' };
}

function StokInventori() {
  const { data: stok, error } = useAutoRefresh(ambilStok);

  const totalStok = stok.reduce((n, s) => n + s.stok, 0);
  const totalKapasitas = stok.reduce((n, s) => n + s.kapasitas, 0);
  const totalDitahan = stok.reduce((n, s) => n + s.ditahan, 0);
  const perluPerhatian = stok.filter((s) => tingkat(s).label !== 'Aman').length;
  const namaMesin = stok[0]?.mesin;
  const statusMesin = stok[0]?.statusMesin;

  // Keterangan sumber data (kecil, di samping judul)
  let sumber = 'Memeriksa...';
  let warnaTitik = 'bg-sky-500';
  if (statusInventori.offline) {
    sumber = statusInventori.sumber === 'cache' ? 'Data tersimpan' : 'Data bawaan';
    warnaTitik = 'bg-amber-500';
  } else if (statusInventori.waktu) {
    sumber = 'Live';
    warnaTitik = 'bg-emerald-500';
  }

  const ringkasan = [
    { label: 'Total slot', nilai: stok.length },
    { label: 'Stok di mesin', nilai: `${totalStok} / ${totalKapasitas}` },
    { label: 'Sedang ditahan', nilai: totalDitahan },
    { label: 'Slot menipis / habis', nilai: perluPerhatian },
  ];

  return (
    <section className="bg-white rounded-2xl shadow-sm border border-sky-100 overflow-hidden mb-7">
      <div className="bg-gradient-to-r from-sky-500 to-blue-600 px-6 py-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-white/20 text-lg">📦</span>
          <div>
            <h2 className="text-white font-bold">Stok Mesin{namaMesin ? ` · ${namaMesin}` : ''}</h2>
            <p className="text-sky-50 text-xs">
              {statusMesin ? `Status mesin: ${statusMesin} · ` : ''}stok per slot
            </p>
          </div>
        </div>
        <span
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-white"
          title={statusInventori.pesan ? `Penyebab: ${statusInventori.pesan}` : ''}
        >
          <span className={`w-2 h-2 rounded-full ${warnaTitik}`}></span>
          {sumber}
        </span>
      </div>

      <div className="p-6">
        {error && <p className="text-sm text-red-500 mb-4">Gagal memuat stok: {error}</p>}

        {stok.length === 0 ? (
          <p className="text-sm text-slate-400">Belum ada data stok</p>
        ) : (
          <>
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-6">
              {ringkasan.map((r) => (
                <div key={r.label} className="rounded-xl bg-sky-50 px-4 py-3">
                  <p className="text-xs text-slate-500">{r.label}</p>
                  <p className="text-xl font-bold text-blue-600">{r.nilai}</p>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-400 uppercase">
                    <th className="py-2 pr-4">Slot</th>
                    <th className="py-2 pr-4">Produk</th>
                    <th className="py-2 pr-4">Harga</th>
                    <th className="py-2 pr-4 w-48">Stok tersedia</th>
                    <th className="py-2 pr-4">Ditahan</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {stok.map((s) => {
                    const t = tingkat(s);
                    const persen = s.kapasitas ? Math.min(100, (s.tersedia / s.kapasitas) * 100) : 0;
                    return (
                      <tr key={s.idSlot} className="border-t border-sky-50">
                        <td className="py-2.5 pr-4 font-mono text-xs text-slate-500">{s.kodeSlot}</td>
                        <td className="py-2.5 pr-4 font-medium text-slate-800">{s.produk}</td>
                        <td className="py-2.5 pr-4 text-slate-600">{formatRupiah(s.harga)}</td>
                        <td className="py-2.5 pr-4">
                          <div className="flex items-center gap-2">
                            <div className="h-2 flex-1 rounded-full bg-sky-50 overflow-hidden">
                              <div className={`h-full rounded-full ${t.bar}`} style={{ width: `${persen}%` }}></div>
                            </div>
                            <span className="text-xs text-slate-500 w-12 text-right">
                              {s.tersedia}/{s.kapasitas}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 pr-4 text-slate-600">{s.ditahan}</td>
                        <td className="py-2.5">
                          <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${t.chip}`}>{t.label}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export default StokInventori;
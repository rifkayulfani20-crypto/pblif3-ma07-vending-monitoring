import { useEffect, useState } from 'react';
import { statusPC9, ORDERS_BASE_URL, BASE_URL } from './api';

// Penanda kecil status server PC9. Detail lengkap muncul saat kursor diarahkan ke penanda.

const WARNA = {
  live: { teks: '#15803d', titik: '#22c55e' },
  offline: { teks: '#b45309', titik: '#f59e0b' },
  cek: { teks: '#0369a1', titik: '#0ea5e9' },
};

function jam(ms) {
  return new Date(ms).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function StatusPC9() {
  // statusPC9 adalah objek biasa (bukan state), jadi layar disegarkan tiap detik
  const [, setDetak] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setDetak((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  // Kalau order tidak diambil dari PC9 (VITE_PC9_URL kosong), tidak ada yang dipantau
  if (ORDERS_BASE_URL === BASE_URL) return null;

  let tipe = 'cek';
  let label = 'Memeriksa PC9';
  let detail = 'Menunggu respons pertama dari server PC9';

  if (statusPC9.offline) {
    tipe = 'offline';
    label = 'PC9 tidak terhubung';
    detail =
      statusPC9.sumber === 'cache'
        ? `Menampilkan data tersimpan (${jam(statusPC9.waktu)})`
        : 'Menampilkan data bawaan';
  } else if (statusPC9.waktu) {
    tipe = 'live';
    label = 'PC9 aktif';
    detail = `Data langsung dari PC9, diperbarui ${jam(statusPC9.waktu)}`;
  }

  const w = WARNA[tipe];
  const bantuan =
    `${detail}\nAlamat: ${ORDERS_BASE_URL}` +
    (statusPC9.pesan ? `\nPenyebab: ${statusPC9.pesan}` : '');

  return (
    <span
      title={bantuan}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        fontSize: 12,
        fontWeight: 600,
        color: w.teks,
        cursor: 'help',
      }}
    >
      <span style={{ width: 8, height: 8, borderRadius: '50%', background: w.titik }} />
      {label}
    </span>
  );
}
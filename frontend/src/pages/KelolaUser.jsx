import { useCallback, useEffect, useState } from 'react';
import { BASE_URL } from '../api';

const API = `${BASE_URL}/api/users`;

// ====== SESUAIKAN BAGIAN INI dengan cara login Anda menyimpan sesi ======
// Mencoba beberapa kunci localStorage yang umum. Kalau kode login Anda memakai kunci lain,
// ganti isi dua fungsi ini saja.
// Sesuai App.jsx: sesi disimpan di sessionStorage (kunci 'token' dan 'username' ditambahkan di handleLogin)
const getToken = () => sessionStorage.getItem('token') || '';
const getUsernameSaya = () => sessionStorage.getItem('username') || '';
// =========================================================================

async function panggil(url, opsi = {}) {
  const r = await fetch(url, {
    ...opsi,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
      ...(opsi.headers || {}),
    },
  });
  // Sesi tidak valid / habis: bersihkan sesi dan kembali ke halaman login
  if (r.status === 401 && getToken()) {
    sessionStorage.clear();
    window.location.assign('/login');
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.message || `Gagal (HTTP ${r.status})`);
  return data;
}

const KOSONG = { username: '', nama: '', password: '', role: 'pengelola', aktif: true };

export default function KelolaUser() {
  const [users, setUsers] = useState([]);
  const [memuat, setMemuat] = useState(true);
  const [pesan, setPesan] = useState(null); // { jenis: 'ok' | 'err', teks }
  const [form, setForm] = useState(null); // null = tertutup
  const [mode, setMode] = useState('tambah'); // 'tambah' | 'ubah'
  const [menyimpan, setMenyimpan] = useState(false);
  const saya = getUsernameSaya();

  const muat = useCallback(async () => {
    try {
      const d = await panggil(API);
      setUsers(d.users);
    } catch (e) {
      setPesan({ jenis: 'err', teks: e.message });
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => { muat(); }, [muat]);

  const bukaTambah = () => { setMode('tambah'); setForm({ ...KOSONG }); setPesan(null); };
  const bukaUbah = (u) => {
    setMode('ubah');
    setForm({ username: u.username, nama: u.nama, password: '', role: u.role, aktif: u.aktif });
    setPesan(null);
  };

  async function simpan(e) {
    e.preventDefault();
    setMenyimpan(true);
    try {
      if (mode === 'tambah') {
        await panggil(API, { method: 'POST', body: JSON.stringify(form) });
        setPesan({ jenis: 'ok', teks: `User ${form.username} berhasil ditambahkan` });
      } else {
        const { username, ...isi } = form;
        if (!isi.password) delete isi.password; // kosong = password tidak diubah
        await panggil(`${API}/${encodeURIComponent(username)}`, { method: 'PUT', body: JSON.stringify(isi) });
        setPesan({ jenis: 'ok', teks: `User ${username} berhasil diubah` });
      }
      setForm(null);
      await muat();
    } catch (err) {
      setPesan({ jenis: 'err', teks: err.message });
    } finally {
      setMenyimpan(false);
    }
  }

  async function hapus(u) {
    if (!window.confirm(`Hapus user "${u.username}"? Tindakan ini tidak bisa dibatalkan.`)) return;
    try {
      await panggil(`${API}/${encodeURIComponent(u.username)}`, { method: 'DELETE' });
      setPesan({ jenis: 'ok', teks: `User ${u.username} dihapus` });
      await muat();
    } catch (err) {
      setPesan({ jenis: 'err', teks: err.message });
    }
  }

  async function ubahStatus(u) {
    try {
      await panggil(`${API}/${encodeURIComponent(u.username)}`, {
        method: 'PUT',
        body: JSON.stringify({ aktif: !u.aktif }),
      });
      await muat();
    } catch (err) {
      setPesan({ jenis: 'err', teks: err.message });
    }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold">Kelola User</h1>
        <button onClick={bukaTambah} className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700">
          + Tambah User
        </button>
      </div>

      {pesan && (
        <div className={`mb-4 p-3 rounded text-sm ${pesan.jenis === 'ok' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
          {pesan.teks}
        </div>
      )}

      <div className="overflow-x-auto bg-white rounded shadow">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-100 text-left">
            <tr>
              <th className="p-3">Username</th>
              <th className="p-3">Nama</th>
              <th className="p-3">Role</th>
              <th className="p-3">Status</th>
              <th className="p-3">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {memuat && <tr><td className="p-3" colSpan={5}>Memuat...</td></tr>}
            {!memuat && users.length === 0 && <tr><td className="p-3" colSpan={5}>Belum ada user.</td></tr>}
            {users.map((u) => {
              const diri = u.username === saya;
              return (
                <tr key={u.username} className="border-t">
                  <td className="p-3 font-medium">{u.username}{diri && <span className="ml-2 text-xs text-gray-500">(Anda)</span>}</td>
                  <td className="p-3">{u.nama}</td>
                  <td className="p-3 capitalize">{u.role}</td>
                  <td className="p-3">
                    <span className={`px-2 py-1 rounded text-xs ${u.aktif ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-600'}`}>
                      {u.aktif ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="p-3 space-x-2">
                    <button onClick={() => bukaUbah(u)} className="text-blue-600 hover:underline">Ubah</button>
                    <button
                      onClick={() => ubahStatus(u)}
                      disabled={diri}
                      className="text-amber-600 hover:underline disabled:opacity-40 disabled:no-underline"
                    >
                      {u.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                    <button
                      onClick={() => hapus(u)}
                      disabled={diri}
                      className="text-red-600 hover:underline disabled:opacity-40 disabled:no-underline"
                    >
                      Hapus
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {form && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <form onSubmit={simpan} className="bg-white rounded shadow-lg w-full max-w-md p-6 space-y-3">
            <h2 className="text-lg font-bold">{mode === 'tambah' ? 'Tambah User' : `Ubah User: ${form.username}`}</h2>

            {mode === 'tambah' && (
              <label className="block text-sm">
                Username
                <input className="mt-1 w-full border rounded p-2" value={form.username} onChange={set('username')} required />
              </label>
            )}
            <label className="block text-sm">
              Nama
              <input className="mt-1 w-full border rounded p-2" value={form.nama} onChange={set('nama')} required />
            </label>
            <label className="block text-sm">
              Password {mode === 'ubah' && <span className="text-gray-500">(kosongkan jika tidak diganti)</span>}
              <input
                type="password"
                className="mt-1 w-full border rounded p-2"
                value={form.password}
                onChange={set('password')}
                minLength={8}
                required={mode === 'tambah'}
                placeholder="Minimal 8 karakter"
              />
            </label>
            <label className="block text-sm">
              Role
              <select
                className="mt-1 w-full border rounded p-2"
                value={form.role}
                onChange={set('role')}
                disabled={mode === 'ubah' && form.username === saya}
              >
                <option value="pengelola">Pengelola</option>
                <option value="owner">Owner</option>
              </select>
            </label>
            {mode === 'ubah' && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.aktif} onChange={set('aktif')} disabled={form.username === saya} />
                Akun aktif
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setForm(null)} className="px-4 py-2 rounded border">Batal</button>
              <button type="submit" disabled={menyimpan} className="px-4 py-2 rounded bg-blue-600 text-white disabled:opacity-50">
                {menyimpan ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
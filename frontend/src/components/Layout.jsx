import { useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';

const MENU = [
  { path: '/', label: 'Dashboard' },
  { path: '/data-mesin', label: 'Data Mesin' },
  { path: '/produk', label: 'Produk' },
  { path: '/transaksi', label: 'Transaksi' },
  { path: '/laporan', label: 'Laporan' },
  { path: '/revenue', label: 'Revenue (Executive)' },
  { path: '/kelola-user', label: 'Kelola User', ownerOnly: true },
];

const JUDUL = {
  '/': 'Dashboard Monitoring',
  '/data-mesin': 'Data Mesin',
  '/produk': 'Produk',
  '/transaksi': 'Transaksi',
  '/laporan': 'Laporan',
  '/revenue': 'Executive Dashboard',
  '/kelola-user': 'Kelola User',
};

function Layout({ user, role, onLogout, children }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // Sidebar mobile: tertutup secara default, dibuka lewat tombol hamburger di header
  const [menuTerbuka, setMenuTerbuka] = useState(false);

  const handleLogout = () => {
    onLogout();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-sky-50 to-blue-100">
      {/* Overlay gelap di belakang sidebar saat dibuka di layar mobile */}
      {menuTerbuka && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-30 md:hidden"
          onClick={() => setMenuTerbuka(false)}
          aria-hidden="true"
        ></div>
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 shrink-0 bg-gradient-to-b from-blue-950 to-slate-900 text-white p-5 print:hidden
          transform transition-transform duration-200 ease-out
          md:relative md:translate-x-0
          ${menuTerbuka ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex items-center justify-between mb-8 px-1">
          <div className="flex items-center gap-3">
            <span className="flex items-center justify-center w-11 h-11 rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-2xl shadow-lg shadow-sky-500/30">🔥</span>
            <div>
              <p className="text-sm font-bold">Sistem Monitoring</p>
              <p className="text-[11px] text-sky-300/70 mt-0.5">Mesin Penjual Makanan Panas</p>
            </div>
          </div>
          {/* Tombol tutup, hanya kelihatan di layar mobile saat sidebar terbuka */}
          <button
            onClick={() => setMenuTerbuka(false)}
            className="md:hidden p-1.5 rounded-lg text-sky-100/70 hover:bg-white/10 hover:text-white"
            aria-label="Tutup menu"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <nav className="flex flex-col gap-1">
          {MENU.filter((item) => !item.ownerOnly || role === 'owner').map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              onClick={() => setMenuTerbuka(false)}
              className={({ isActive }) =>
                `px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-lg shadow-blue-600/30'
                    : 'text-sky-100/70 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <main className="flex-1 min-w-0 p-4 sm:p-8">
        <div className="max-w-[1400px] mx-auto">
          <header className="flex justify-between items-center mb-7 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {/* Tombol hamburger, hanya kelihatan di layar mobile/tablet */}
              <button
                onClick={() => setMenuTerbuka(true)}
                className="md:hidden shrink-0 p-2 rounded-lg bg-white border border-sky-200 text-blue-700 hover:bg-sky-50 transition-colors print:hidden"
                aria-label="Buka menu"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 6h18M3 12h18M3 18h18" /></svg>
              </button>
              <h1 className="text-lg sm:text-2xl font-bold text-slate-900 truncate">{JUDUL[pathname] || 'Dashboard Monitoring'}</h1>
            </div>
            <div className="flex items-center gap-2 sm:gap-4 text-sm print:hidden shrink-0">
              <span className="flex items-center justify-center w-9 h-9 rounded-full bg-gradient-to-br from-sky-500 to-blue-600 text-white font-bold shrink-0">
                {(user || '?').charAt(0).toUpperCase()}
              </span>
              <span className="font-medium hidden sm:inline">{user}</span>
              <span className="px-2.5 py-1 rounded-full bg-sky-100 text-blue-700 text-xs font-semibold hidden sm:inline">
                {role === 'owner' ? 'Owner' : 'Pengelola'}
              </span>
              <button
                onClick={handleLogout}
                className="px-3 sm:px-4 py-2 bg-white border border-sky-200 rounded-lg text-sm font-semibold text-blue-700 hover:bg-sky-50 transition-colors"
              >
                Logout
              </button>
            </div>
          </header>

          {children}
        </div>
      </main>
    </div>
  );
}

export default Layout;
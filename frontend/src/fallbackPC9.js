// Data bawaan (snapshot) dari server PC9, diambil dari JSON yang mereka kirim.
// Dipakai HANYA kalau server PC9 tidak bisa dihubungi DAN browser belum punya
// simpanan hasil terakhir. Bentuknya sama persis dengan response asli PC9,
// jadi normalisasiOrder dan normalisasiProduk bisa memprosesnya seperti biasa.
//
// Data ini statis (tidak ikut berubah). Kalau PC9 menambah order baru,
// perbarui isi file ini dengan hasil terbaru dari /api/v1/orders dan /api/v1/products.

const MESIN_A = { id: 1, name: 'Vending Machine Kampus A', location: 'Gedung A - Lantai 1', status: 'active' };
const NASI_GORENG = { id: 1, category_id: 1, name: 'Nasi Goreng', price: '15000.00', is_available: true };

export const CADANGAN_ORDER = {
  success: true,
  message: 'Data bawaan (server PC9 tidak aktif)',
  data: [
    {
      id: 4, machine_id: 1, order_number: 'ORD-ANGEL-TEST-004', total_price: '15000.00', status: 'completed',
      created_at: '2026-10-27T14:04:37.000000Z', machine: MESIN_A,
      order_items: [{ id: 4, product_id: 1, quantity: 1, price: '15000.00', product: NASI_GORENG }],
      payments: [{ id: 4, payment_method: 'QRIS', payment_status: 'paid' }],
    },
    {
      id: 3, machine_id: 1, order_number: 'ORD-ANGEL-TEST-003', total_price: '15000.00', status: 'paid',
      created_at: '2026-10-27T10:20:22.000000Z', machine: MESIN_A,
      order_items: [{ id: 3, product_id: 1, quantity: 1, price: '15000.00', product: NASI_GORENG }],
      payments: [{ id: 2, payment_method: 'qris', payment_status: 'paid' }],
    },
    {
      id: 2, machine_id: 1, order_number: 'ORD-TEST-ANGEL-001', total_price: '15000.00', status: 'paid',
      created_at: '2026-10-20T05:53:26.000000Z', machine: MESIN_A,
      order_items: [],
      payments: [{ id: 3, payment_method: 'qris', payment_status: 'paid' }],
    },
    {
      id: 1, machine_id: 1, order_number: 'ORD-KEPRI-TEST-001', total_price: '30000.00', status: 'completed',
      created_at: '2026-10-19T06:45:06.000000Z', machine: MESIN_A,
      order_items: [
        { id: 1, product_id: 1, quantity: 1, price: '15000.00', product: NASI_GORENG },
        { id: 2, product_id: 1, quantity: 1, price: '15000.00', product: NASI_GORENG },
      ],
      payments: [{ id: 1, payment_method: 'qris', payment_status: 'paid' }],
    },
  ],
};

export const CADANGAN_PRODUK = {
  success: true,
  message: 'Data bawaan (server PC9 tidak aktif)',
  data: [
    { id: 1, category_id: 1, name: 'Nasi Goreng', description: 'Nasi goreng hangat siap disajikan', price: '15000.00', image: null, is_available: true },
    { id: 2, category_id: 1, name: 'Mie Goreng', description: 'Mie goreng hangat siap disajikan', price: '12000.00', image: null, is_available: true },
    { id: 7, category_id: 1, name: 'Mie Tarempa Original', description: 'Mie khas Tarempa, Kepulauan Riau, disajikan hangat.', price: '12000.00', image: null, is_available: true },
    { id: 8, category_id: 1, name: 'Mie Tarempa Ayam', description: 'Mie Tarempa dengan ayam, disajikan hangat.', price: '15000.00', image: null, is_available: true },
    { id: 9, category_id: 1, name: 'Mie Lendir', description: 'Mie khas Melayu dengan kuah kacang kental.', price: '12000.00', image: null, is_available: true },
    { id: 10, category_id: 1, name: 'Nasi Dagang', description: 'Hidangan nasi dengan lauk khas Melayu.', price: '15000.00', image: null, is_available: true },
    { id: 11, category_id: 2, name: 'Luti Gendang Cokelat', description: 'Luti Gendang dengan isian cokelat.', price: '10000.00', image: null, is_available: true },
    { id: 12, category_id: 2, name: 'Luti Gendang Abon', description: 'Luti Gendang dengan isian abon.', price: '10000.00', image: null, is_available: true },
  ],
};

// ---- Inventori (stok) mesin nomor 3 dari server di Vercel ----
// Snapshot dari hasil GET /api/v1/inventory?machine_id=3 (gambar sengaja tidak disertakan).
// Dipakai hanya kalau server itu tidak bisa dihubungi dan browser belum punya simpanan.
const MESIN_PTR = { id: 3, name: 'Vending Machine Ptr', status: 'ONLINE' };
const baris = (idSlot, kode, idProduk, nama, harga, stok, ditahan) => ({
  machine: MESIN_PTR,
  slot: { id: idSlot, slot_code: kode, capacity: 10 },
  product: { id: idProduk, name: nama, price: harga, image: null },
  current_qty: stok,
  hold_qty: ditahan,
  available_qty: stok - ditahan,
});

export const CADANGAN_INVENTORI = {
  success: true,
  message: 'Data bawaan (server inventori tidak aktif)',
  data: [
    baris(3, 'A03', 1, 'Mie Lendir', '15000.00', 7, 3),
    baris(5, 'A04', 12, 'Ayam Bakar Taliwang', '17100.00', 10, 0),
    baris(7, 'A05', 11, 'Ayam Geprek', '22500.00', 10, 1),
    baris(10, 'A08', 13, 'Ayam Goreng', '11050.00', 10, 0),
    baris(11, 'A09', 8, 'Bakso Sapi Kuah (Tanpa Mie)', '14000.00', 10, 0),
    baris(12, 'A10', 3, 'Bihun Goreng Sayur', '15500.00', 10, 0),
    baris(13, 'A11', 14, 'Bubur Ayam', '14900.00', 10, 0),
    baris(14, 'A12', 21, 'Capcay Goreng / Kuah (Ayam)', '12500.00', 10, 0),
    baris(15, 'A13', 15, 'Dendeng Balado Basah', '14500.00', 10, 0),
    baris(16, 'A14', 6, 'Lemper Ayam', '9000.00', 10, 0),
    baris(17, 'A15', 18, 'Lontong Sayur', '21000.00', 10, 0),
    baris(18, 'A16', 19, 'Mie Ayam', '22500.00', 10, 0),
    baris(19, 'A17', 10, 'Nasi Goreng', '16800.00', 10, 0),
    baris(20, 'A18', 20, 'Nasi Padang Ayam Pop', '30500.00', 10, 0),
    baris(21, 'A19', 4, 'Nasi Uduk', '23000.00', 10, 0),
    baris(22, 'A20', 16, 'Pecel Lele', '12500.00', 10, 0),
    baris(23, 'A21', 9, 'Rawon Daging Sapi', '16000.00', 10, 0),
    baris(24, 'A22', 17, 'Sayur Sop', '5000.00', 10, 0),
    baris(25, 'A23', 17, 'Sayur Sop', '5000.00', 10, 0),
    baris(26, 'A24', 7, 'Soto Ayam Bening', '12500.00', 10, 0),
    baris(27, 'A25', 5, 'Sup Tahu Telur', '7000.00', 10, 0),
  ],
};
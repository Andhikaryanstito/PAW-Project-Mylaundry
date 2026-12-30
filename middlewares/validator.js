/**
 * ====================================================================
 * MIDDLEWARE VALIDASI INPUT SERVER-SIDE (PPAW - WEEK 12)
 * ====================================================================
 * Memastikan seluruh data yang dikirim pengguna divalidasi secara ketat
 * di sisi server (tidak hanya mengandalkan atribut required/min/max HTML).
 *
 * Penulis: Andhika Ryan Stito (20240140263) - Kelas D
 * ====================================================================
 */

const appConfig = require('../config/appConfig');

const ALLOWED_CATEGORIES = ['Kiloan', 'Satuan', 'Treatment'];
const ALLOWED_PAYMENT_STATUS = ['Lunas', 'Belum Lunas'];
const ALLOWED_PAYMENT_METHODS = ['Tunai', 'QRIS', '-'];
const MAX_PG_INT = 2147483647;
const MAX_PRODUCT_PRICE = 10000000; // Maksimal Rp 10.000.000
const MIN_PRODUCT_PRICE = 100;      // Minimal Rp 100
const MAX_ESTIMASI_JAM = 720;       // Maksimal 30 hari (720 jam)

/**
 * Memeriksa apakah nilai merupakan bilangan bulat positif murni (tanpa huruf/simbol campur)
 */
function parseStrictInteger(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || !Number.isInteger(value)) return null;
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^-?\d+$/.test(trimmed)) return null;
    const num = Number(trimmed);
    if (!Number.isSafeInteger(num)) return null;
    return num;
  }
  return null;
}

/**
 * Memeriksa apakah nilai merupakan angka desimal/bulat murni
 */
function parseStrictNumber(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return null;
    const num = Number(trimmed);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

/**
 * Validasi parameter :id produk harus bilangan bulat positif valid (PostgreSQL INT)
 */
function validateProductIdParam(req, res, next) {
  const parsedId = parseStrictInteger(req.params.id);
  if (parsedId === null || parsedId <= 0 || parsedId > MAX_PG_INT) {
    return res.status(400).json({
      status: 'error',
      message: 'Parameter ID produk tidak valid. ID harus berupa bilangan bulat positif.',
      errors: ['Parameter ID produk harus berupa angka bulat positif (1 - 2147483647).']
    });
  }
  req.params.id = String(parsedId);
  next();
}

/**
 * Validasi input pembuatan produk baru (POST /api/produk)
 */
function validateCreateProduct(req, res, next) {
  const { nama, harga, kategori, satuan, estimasi_jam, durasi_label, deskripsi, badge } = req.body || {};
  const errors = [];

  // 1. Validasi Nama Layanan
  if (nama === undefined || nama === null || typeof nama !== 'string' || nama.trim().length < 2) {
    errors.push('Nama layanan wajib diisi minimal 2 karakter.');
  } else if (nama.trim().length > 100) {
    errors.push('Nama layanan maksimal 100 karakter.');
  }

  // 2. Validasi Harga (wajib angka bulat positif dengan batas atas wajar)
  if (harga === undefined || harga === null || harga === '') {
    errors.push('Harga layanan wajib diisi.');
  } else {
    const numHarga = parseStrictInteger(harga);
    if (numHarga === null) {
      errors.push('Harga layanan harus berupa bilangan bulat murni tanpa huruf atau simbol.');
    } else if (numHarga < MIN_PRODUCT_PRICE) {
      errors.push(`Harga layanan minimal Rp ${MIN_PRODUCT_PRICE.toLocaleString('id-ID')}.`);
    } else if (numHarga > MAX_PRODUCT_PRICE) {
      errors.push(`Harga layanan melebihi batas maksimum (maksimal Rp ${MAX_PRODUCT_PRICE.toLocaleString('id-ID')}).`);
    }
  }

  // 3. Validasi Estimasi Jam
  if (estimasi_jam !== undefined && estimasi_jam !== null && estimasi_jam !== '') {
    const numEstimasi = parseStrictInteger(estimasi_jam);
    if (numEstimasi === null) {
      errors.push('Estimasi durasi pengerjaan harus berupa angka jam bulat murni.');
    } else if (numEstimasi <= 0 || numEstimasi > MAX_ESTIMASI_JAM) {
      errors.push(`Estimasi durasi pengerjaan harus antara 1 hingga ${MAX_ESTIMASI_JAM} jam.`);
    }
  }

  // 4. Validasi Kategori
  if (kategori !== undefined && kategori !== null && kategori !== '') {
    if (typeof kategori !== 'string' || !ALLOWED_CATEGORIES.includes(kategori)) {
      errors.push(`Kategori tidak valid. Pilihan yang diizinkan: ${ALLOWED_CATEGORIES.join(', ')}.`);
    }
  }

  // 5. Validasi panjang field opsional
  if (satuan !== undefined && (typeof satuan !== 'string' || satuan.length > 20)) {
    errors.push('Satuan hitung harus berupa teks maksimal 20 karakter.');
  }
  if (durasi_label !== undefined && (typeof durasi_label !== 'string' || durasi_label.length > 50)) {
    errors.push('Label durasi maksimal 50 karakter.');
  }
  if (badge !== undefined && (typeof badge !== 'string' || badge.length > 50)) {
    errors.push('Badge promosi maksimal 50 karakter.');
  }
  if (deskripsi !== undefined && (typeof deskripsi !== 'string' || deskripsi.length > 500)) {
    errors.push('Deskripsi layanan maksimal 500 karakter.');
  }

  if (errors.length > 0) {
    return res.status(400).json({
      status: 'error',
      message: errors[0],
      errors
    });
  }

  next();
}

/**
 * Validasi input pembaruan produk (PUT /api/produk/:id)
 */
function validateUpdateProduct(req, res, next) {
  const { nama, harga, kategori, satuan, estimasi_jam, durasi_label, deskripsi, badge } = req.body || {};
  const errors = [];

  if (nama !== undefined) {
    if (typeof nama !== 'string' || nama.trim().length < 2) {
      errors.push('Nama layanan wajib diisi minimal 2 karakter.');
    } else if (nama.trim().length > 100) {
      errors.push('Nama layanan maksimal 100 karakter.');
    }
  }

  if (harga !== undefined) {
    const numHarga = parseStrictInteger(harga);
    if (numHarga === null) {
      errors.push('Harga layanan harus berupa bilangan bulat murni.');
    } else if (numHarga < MIN_PRODUCT_PRICE || numHarga > MAX_PRODUCT_PRICE) {
      errors.push(`Harga layanan harus antara Rp ${MIN_PRODUCT_PRICE.toLocaleString('id-ID')} hingga Rp ${MAX_PRODUCT_PRICE.toLocaleString('id-ID')}.`);
    }
  }

  if (estimasi_jam !== undefined) {
    const numEstimasi = parseStrictInteger(estimasi_jam);
    if (numEstimasi === null || numEstimasi <= 0 || numEstimasi > MAX_ESTIMASI_JAM) {
      errors.push(`Estimasi durasi pengerjaan harus berupa angka bulat antara 1 - ${MAX_ESTIMASI_JAM} jam.`);
    }
  }

  if (kategori !== undefined && (typeof kategori !== 'string' || !ALLOWED_CATEGORIES.includes(kategori))) {
    errors.push(`Kategori tidak valid. Pilihan yang diizinkan: ${ALLOWED_CATEGORIES.join(', ')}.`);
  }

  if (satuan !== undefined && (typeof satuan !== 'string' || satuan.length > 20)) {
    errors.push('Satuan hitung maksimal 20 karakter.');
  }
  if (durasi_label !== undefined && (typeof durasi_label !== 'string' || durasi_label.length > 50)) {
    errors.push('Label durasi maksimal 50 karakter.');
  }
  if (badge !== undefined && (typeof badge !== 'string' || badge.length > 50)) {
    errors.push('Badge promosi maksimal 50 karakter.');
  }
  if (deskripsi !== undefined && (typeof deskripsi !== 'string' || deskripsi.length > 500)) {
    errors.push('Deskripsi layanan maksimal 500 karakter.');
  }

  if (errors.length > 0) {
    return res.status(400).json({
      status: 'error',
      message: errors[0],
      errors
    });
  }

  next();
}

/**
 * Validasi input transaksi pesanan baru (POST /api/pesanan)
 */
function validateCreateOrder(req, res, next) {
  const body = req.body || {};
  const rawName = body.name ?? body.customerName ?? body.nama;
  const rawPhone = body.phone ?? body.wa ?? body.telepon ?? body.no_hp;
  const { weight, notes, paymentStatus, paymentMethod } = body;
  const errors = [];

  if (typeof rawName !== 'string' || rawName.trim().length < 2) {
    errors.push('Nama pelanggan wajib diisi (minimal 2 karakter).');
  } else if (rawName.trim().length > 100) {
    errors.push('Nama pelanggan maksimal 100 karakter.');
  }

  const cleanPhone = typeof rawPhone === 'string' || typeof rawPhone === 'number'
    ? String(rawPhone).replace(/[^0-9]/g, '')
    : '';
  if (!cleanPhone || cleanPhone.length < 10 || cleanPhone.length > 15) {
    errors.push('Nomor WhatsApp tidak valid. Masukkan 10-15 digit angka (contoh: 081234567890).');
  }

  const numWeight = parseStrictNumber(weight);
  if (numWeight === null || numWeight < 0.1 || numWeight > 200) {
    errors.push('Berat cucian harus berupa angka positif antara 0.1 - 200 Kg.');
  }

  if (notes !== undefined && (typeof notes !== 'string' || notes.length > 300)) {
    errors.push('Catatan cucian maksimal 300 karakter.');
  }

  if (paymentStatus !== undefined && !ALLOWED_PAYMENT_STATUS.includes(paymentStatus)) {
    errors.push(`Status pembayaran tidak valid. Pilihan: ${ALLOWED_PAYMENT_STATUS.join(', ')}.`);
  }

  if (paymentMethod !== undefined && !ALLOWED_PAYMENT_METHODS.includes(paymentMethod)) {
    errors.push(`Metode pembayaran tidak valid. Pilihan: ${ALLOWED_PAYMENT_METHODS.join(', ')}.`);
  }

  if (errors.length > 0) {
    return res.status(400).json({
      status: 'error',
      message: errors[0],
      errors
    });
  }

  next();
}

/**
 * Validasi input pelanggan CRM (POST /api/pelanggan & PUT /api/pelanggan/:id)
 */
function validateCustomer(req, res, next) {
  const body = req.body || {};
  const rawName = body.name ?? body.nama;
  const rawPhone = body.phone ?? body.telepon ?? body.no_hp ?? body.wa;
  const { note, address } = body;
  const errors = [];

  if (typeof rawName !== 'string' || rawName.trim().length < 2) {
    errors.push('Nama pelanggan wajib diisi (minimal 2 karakter).');
  } else if (rawName.trim().length > 100) {
    errors.push('Nama pelanggan maksimal 100 karakter.');
  }

  const cleanPhone = typeof rawPhone === 'string' || typeof rawPhone === 'number'
    ? String(rawPhone).replace(/[^0-9]/g, '')
    : '';
  if (!cleanPhone || cleanPhone.length < 10 || cleanPhone.length > 15) {
    errors.push('Nomor WhatsApp tidak valid. Masukkan 10-15 digit angka (contoh: 081234567890).');
  }

  if (note !== undefined && (typeof note !== 'string' || note.length > 300)) {
    errors.push('Catatan pelanggan maksimal 300 karakter.');
  }
  if (address !== undefined && (typeof address !== 'string' || address.length > 300)) {
    errors.push('Alamat pelanggan maksimal 300 karakter.');
  }

  if (errors.length > 0) {
    return res.status(400).json({
      status: 'error',
      message: errors[0],
      errors
    });
  }

  next();
}

/**
 * Validasi input login kasir (POST /login)
 */
function validateLogin(req, res, next) {
  const { username, password } = req.body || {};

  if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password.trim()) {
    return res.status(400).render('login', {
      title: 'Masuk Kasir - MyLaundry POS',
      appConfig,
      error: 'Harap isi username/email dan kata sandi.',
      message: null
    });
  }

  if (username.trim().length > 100 || password.length > 100) {
    return res.status(400).render('login', {
      title: 'Masuk Kasir - MyLaundry POS',
      appConfig,
      error: 'Input username atau kata sandi melebihi batas panjang maksimum (100 karakter).',
      message: null
    });
  }

  next();
}

/**
 * Validasi pembaruan status pesanan (PATCH /api/pesanan/:id/status)
 * Menolak input kosong, hanya spasi, atau status di luar daftar yang diizinkan.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {void}
 */
const ALLOWED_ORDER_STATUSES = ['Diproses', 'Siap Diambil', 'Selesai', 'Diambil', 'Menumpuk'];

function validateOrderStatus(req, res, next) {
  const rawStatus = req.body && req.body.status;
  if (typeof rawStatus !== 'string' || !rawStatus.trim()) {
    return res.status(400).json({
      status: 'error',
      message: 'Status baru wajib diisi dan tidak boleh kosong atau hanya spasi.'
    });
  }

  const trimmedStatus = rawStatus.trim();
  if (!ALLOWED_ORDER_STATUSES.includes(trimmedStatus)) {
    return res.status(400).json({
      status: 'error',
      message: `Status pesanan tidak valid. Pilihan: ${ALLOWED_ORDER_STATUSES.join(', ')}.`
    });
  }

  req.body.status = trimmedStatus;
  next();
}

/**
 * Validasi parameter query pencarian (?q=...)
 */
function validateSearchQuery(req, res, next) {
  if (req.query && req.query.q !== undefined) {
    if (typeof req.query.q !== 'string') {
      return res.status(400).json({
        status: 'error',
        message: 'Parameter pencarian (q) harus berupa teks.'
      });
    }
    if (req.query.q.length > 100) {
      return res.status(400).json({
        status: 'error',
        message: 'Kata kunci pencarian terlalu panjang (maksimal 100 karakter).'
      });
    }
  }
  next();
}

module.exports = {
  parseStrictInteger,
  parseStrictNumber,
  validateProductIdParam,
  validateCreateProduct,
  validateUpdateProduct,
  validateCreateOrder,
  validateOrderStatus,
  validateCustomer,
  validateLogin,
  validateSearchQuery,
  ALLOWED_ORDER_STATUSES,
  MAX_PRODUCT_PRICE,
  MIN_PRODUCT_PRICE,
  MAX_ESTIMASI_JAM
};

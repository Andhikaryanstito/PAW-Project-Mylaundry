/**
 * Controller API Endpoint
 * Tugas Praktikum PAW Week 8:
 * - Integrasi Database PostgreSQL & Operasi CRUD Lengkap:
 *   1. GET    /api/status      -> Status aplikasi & koneksi database
 *   2. GET    /api/produk      -> Tampil semua produk dari DB (Array JSON)
 *   3. GET    /api/produk/:id  -> Detail 1 produk berdasarkan ID dari DB
 *   4. POST   /api/produk      -> Tambah produk baru ke DB
 *   5. PUT    /api/produk/:id  -> Perbarui data produk di DB
 *   6. DELETE /api/produk/:id  -> Hapus data produk dari DB
 */

const ProductModel = require('../models/productModel');
const OrderModel = require('../models/orderModel');
const CustomerModel = require('../models/customerModel');
const UserModel = require('../models/userModel');
const appConfig = require('../config/appConfig');
const db = require('../config/database');
const TelegramService = require('../services/telegram.service');
const MetricsService = require('../services/metrics.service');
const { sanitizeText } = require('../middlewares/sanitizer');
const {
  parseStrictInteger,
  MIN_PRODUCT_PRICE,
  MAX_PRODUCT_PRICE,
  MAX_ESTIMASI_JAM,
  ALLOWED_ORDER_STATUSES
} = require('../middlewares/validator');

/**
 * Helper DRY untuk memvalidasi dan menormalisasi payload pelanggan.
 * Digunakan bersama oleh createPelanggan dan updatePelanggan.
 * @param {object} body - Request body pelanggan.
 * @returns {{ error: string|null, data?: { name: string, phone: string, note: string } }}
 */
function normalizeCustomerPayload(body = {}) {
  const { note, address } = body;
  const rawName = String(body.name || body.nama || '').trim();
  const rawPhone = String(body.phone || body.telepon || body.no_hp || body.wa || '').trim();

  if (!rawName || rawName.length < 2) {
    return { error: 'Nama pelanggan wajib diisi (minimal 2 karakter).' };
  }

  const cleanPhone = rawPhone.replace(/[^0-9]/g, '');
  if (!cleanPhone || cleanPhone.length < 10 || cleanPhone.length > 15) {
    return { error: 'Nomor WhatsApp tidak valid. Masukkan 10-15 digit angka (contoh: 081234567890).' };
  }

  const formattedPhone = cleanPhone.startsWith('62')
    ? '0' + cleanPhone.slice(2)
    : (cleanPhone.startsWith('0') ? cleanPhone : '0' + cleanPhone);

  return {
    error: null,
    data: {
      name: rawName,
      phone: formattedPhone,
      note: String(note || address || '-').trim()
    }
  };
}

class ApiController {
  /**
   * Endpoint liveness check: GET /health
   * Memastikan proses aplikasi hidup dan mampu merespons HTTP request.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   * @returns {import('express').Response}
   */
  static getHealth(req, res) {
    return res.status(200).json({
      status: 'ok',
      app: appConfig.appName,
      uptimeSeconds: Math.floor(process.uptime()),
      requestId: req.requestId || null,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * Endpoint readiness check: GET /ready
   * Memastikan aplikasi dan dependensi database PostgreSQL siap melayani request.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   * @returns {Promise<import('express').Response>}
   */
  static async getReady(req, res) {
    try {
      await db.query('SELECT 1');
      return res.status(200).json({
        status: 'ready',
        database: {
          engine: 'PostgreSQL',
          name: db.dbConfig.database,
          status: 'connected'
        },
        requestId: req.requestId || null,
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      return res.status(503).json({
        status: 'not_ready',
        database: {
          engine: 'PostgreSQL',
          name: db.dbConfig.database,
          status: 'disconnected',
          error: err.message
        },
        requestId: req.requestId || null,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Endpoint ringkasan metrik performa: GET /api/metrics
   * Mengembalikan p50, p95, p99, total request, status HTTP, error 5xx, dan memory usage.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   * @returns {import('express').Response}
   */
  static getMetrics(req, res) {
    return res.status(200).json({
      status: 'success',
      requestId: req.requestId || null,
      data: MetricsService.getSummary()
    });
  }

  /**
   * Endpoint: GET /api/status
   * Mengirimkan status server, aplikasi, dan koneksi database dalam format JSON
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   * @returns {Promise<import('express').Response>}
   */
  static async getStatus(req, res) {
    const uptimeSeconds = process.uptime();
    const formattedUptime = `${Math.floor(uptimeSeconds / 60)} menit ${Math.floor(uptimeSeconds % 60)} detik`;

    let dbStatus = 'connected';
    try {
      await db.query('SELECT 1');
    } catch (err) {
      dbStatus = `disconnected (${err.message})`;
    }

    return res.status(200).json({
      status: 'success',
      message: 'Server MyLaundry POS berjalan normal dan terhubung ke Database.',
      app: appConfig.appName,
      version: '2.0.0 (Week 15 - Monitoring & Refactoring)',
      environment: appConfig.env,
      timestamp: new Date().toISOString(),
      uptime: formattedUptime,
      database: {
        engine: 'PostgreSQL',
        status: dbStatus,
        databaseName: db.dbConfig.database
      },
      memoryUsage: {
        rss: `${Math.round(process.memoryUsage().rss / 1024 / 1024)} MB`,
        heapUsed: `${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)} MB`
      },
      store: {
        name: appConfig.store.name,
        branch: appConfig.store.branch,
        owner: appConfig.store.owner
      }
    });
  }

  /**
   * Endpoint: GET /api/produk (mendukung ?q=keyword dengan parameterized query)
   * Mengambil seluruh data produk atau hasil pencarian aman dari database PostgreSQL
   */
  static async getProduk(req, res) {
    try {
      const q = req.query && typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const products = q ? await ProductModel.search(q) : await ProductModel.getAll();
      return res.status(200).json(products);
    } catch (err) {
      console.error('[API ERROR] Gagal mengambil data produk:', err);
      return res.status(500).json({
        status: 'error',
        message: 'Gagal mengambil data produk dari database.',
        error: err.message
      });
    }
  }

  /**
   * Endpoint: GET /api/produk/:id
   * Mengambil detail satu data produk berdasarkan ID dari database
   */
  static async getProdukById(req, res) {
    try {
      const { id } = req.params;
      const product = await ProductModel.getById(id);

      if (!product) {
        return res.status(404).json({
          status: 'error',
          message: `Produk dengan ID ${id} tidak ditemukan di database.`
        });
      }

      return res.status(200).json({
        status: 'success',
        data: product
      });
    } catch (err) {
      console.error('[API ERROR] Gagal mengambil detail produk:', err);
      return res.status(500).json({
        status: 'error',
        message: 'Terjadi kesalahan pada server saat mengambil detail produk.',
        error: err.message
      });
    }
  }

  /**
   * Endpoint: POST /api/produk
   * Menambahkan data produk baru ke dalam database PostgreSQL (CREATE)
   */
  static async createProduk(req, res) {
    try {
      const { nama, harga, kategori, satuan, estimasi_jam, durasi_label, deskripsi, badge, icon, kode } = req.body;

      const cleanNama = typeof nama === 'string' ? sanitizeText(nama) : '';
      if (!cleanNama || cleanNama.length < 2 || cleanNama.length > 100) {
        return res.status(400).json({
          status: 'error',
          message: 'Nama layanan wajib diisi 2-100 karakter.'
        });
      }

      const numHarga = parseStrictInteger(harga);
      if (numHarga === null || numHarga < MIN_PRODUCT_PRICE || numHarga > MAX_PRODUCT_PRICE) {
        return res.status(400).json({
          status: 'error',
          message: `Harga layanan harus berupa angka bulat antara Rp ${MIN_PRODUCT_PRICE.toLocaleString('id-ID')} - Rp ${MAX_PRODUCT_PRICE.toLocaleString('id-ID')}.`
        });
      }

      const numEstimasi = parseStrictInteger(estimasi_jam === undefined || estimasi_jam === '' ? 24 : estimasi_jam);
      if (numEstimasi === null || numEstimasi <= 0 || numEstimasi > MAX_ESTIMASI_JAM) {
        return res.status(400).json({
          status: 'error',
          message: `Estimasi durasi pengerjaan harus berupa angka jam positif (1 - ${MAX_ESTIMASI_JAM} jam).`
        });
      }

      const newProduct = await ProductModel.create({
        nama: cleanNama,
        harga: numHarga,
        kategori: kategori || 'Kiloan',
        satuan: satuan ? sanitizeText(satuan) : 'kg',
        estimasi_jam: numEstimasi,
        durasi_label: durasi_label ? sanitizeText(durasi_label) : `${numEstimasi} Jam`,
        deskripsi: deskripsi ? sanitizeText(deskripsi) : '',
        badge: badge ? sanitizeText(badge) : '',
        icon: icon || '🧺',
        kode: kode ? sanitizeText(kode) : undefined
      });

      return res.status(201).json({
        status: 'success',
        message: 'Produk berhasil ditambahkan ke database PostgreSQL.',
        data: newProduct
      });
    } catch (err) {
      console.error('[API ERROR] Gagal menambahkan produk:', err);
      return res.status(500).json({
        status: 'error',
        message: 'Gagal menambahkan data produk ke database.',
        error: err.message
      });
    }
  }

  /**
   * Endpoint: PUT /api/produk/:id
   * Memperbarui data produk berdasarkan ID di database (UPDATE)
   */
  static async updateProduk(req, res) {
    try {
      const { id } = req.params;
      const { nama, harga, kategori, satuan, estimasi_jam, durasi_label, deskripsi, badge, icon } = req.body;

      if (nama !== undefined && (typeof nama !== 'string' || nama.trim().length < 2)) {
        return res.status(400).json({
          status: 'error',
          message: 'Nama layanan wajib diisi minimal 2 karakter.'
        });
      }

      if (harga !== undefined) {
        const parsedHarga = parseInt(harga, 10);
        if (isNaN(parsedHarga) || parsedHarga <= 0) {
          return res.status(400).json({
            status: 'error',
            message: 'Harga layanan harus berupa angka positif lebih dari 0.'
          });
        }
      }

      if (estimasi_jam !== undefined) {
        const parsedEstimasi = parseInt(estimasi_jam, 10);
        if (isNaN(parsedEstimasi) || parsedEstimasi <= 0) {
          return res.status(400).json({
            status: 'error',
            message: 'Estimasi durasi pengerjaan harus berupa angka jam positif.'
          });
        }
      }

      const existing = await ProductModel.getById(id);
      if (!existing) {
        return res.status(404).json({
          status: 'error',
          message: `Produk dengan ID ${id} tidak ditemukan, tidak dapat diperbarui.`
        });
      }

      const numHarga = harga !== undefined ? parseInt(harga, 10) : existing.harga;
      const numEstimasi = estimasi_jam !== undefined ? parseInt(estimasi_jam, 10) : existing.estimasi_jam;

      const updated = await ProductModel.update(id, {
        nama: nama ? nama.trim() : existing.nama,
        harga: numHarga,
        kategori: kategori || existing.kategori,
        satuan: satuan ? satuan.trim() : existing.satuan,
        estimasi_jam: numEstimasi,
        durasi_label: durasi_label ? durasi_label.trim() : existing.durasi_label,
        deskripsi: deskripsi !== undefined ? deskripsi.trim() : existing.deskripsi,
        badge: badge !== undefined ? badge.trim() : existing.badge,
        icon: icon || existing.icon
      });

      return res.status(200).json({
        status: 'success',
        message: `Data produk ID ${id} berhasil diperbarui di database.`,
        data: updated
      });
    } catch (err) {
      console.error('[API ERROR] Gagal memperbarui produk:', err);
      return res.status(500).json({
        status: 'error',
        message: 'Gagal memperbarui data produk di database.',
        error: err.message
      });
    }
  }

  /**
   * Endpoint: DELETE /api/produk/:id
   * Menghapus data produk berdasarkan ID dari database (DELETE)
   */
  static async deleteProduk(req, res) {
    try {
      const { id } = req.params;
      const deleted = await ProductModel.delete(id);

      if (!deleted) {
        return res.status(404).json({
          status: 'error',
          message: `Produk dengan ID ${id} tidak ditemukan atau sudah dihapus sebelumnya.`
        });
      }

      return res.status(200).json({
        status: 'success',
        message: `Produk '${deleted.nama}' (ID ${id}) berhasil dihapus dari database.`,
        data: deleted
      });
    } catch (err) {
      console.error('[API ERROR] Gagal menghapus produk:', err);
      return res.status(500).json({
        status: 'error',
        message: 'Gagal menghapus produk dari database.',
        error: err.message
      });
    }
  }

  /**
   * Endpoint Tambahan: GET /api/antrean
   * Mengambil data seluruh antrean cucian dan ringkasan statistik toko
   */
  static getAntrean(req, res) {
    const orders = OrderModel.getAll();
    const stats = OrderModel.getStats();

    return res.status(200).json({
      status: 'success',
      stats: stats,
      total: orders.length,
      data: orders
    });
  }

  /**
   * Endpoint Tambahan: POST /api/pesanan
   * Menyimpan transaksi kasir baru
   */
  static async createOrder(req, res) {
    try {
      const { packageCode, weight, notes, paymentStatus, paymentMethod, readyTime } = req.body;
      const rawName = String(req.body.name || req.body.customerName || req.body.nama || '').trim();
      const rawPhone = String(req.body.phone || req.body.wa || req.body.telepon || req.body.no_hp || '').trim();

      if (!rawName || rawName.length < 2) {
        return res.status(400).json({
          status: 'error',
          message: 'Nama pelanggan wajib diisi (minimal 2 karakter).'
        });
      }

      // Validasi ketat nomor telepon: hanya digit, 10-15 digit
      const cleanPhone = rawPhone.replace(/[^0-9]/g, '');
      if (!cleanPhone || cleanPhone.length < 10 || cleanPhone.length > 15) {
        return res.status(400).json({
          status: 'error',
          message: 'Nomor WhatsApp tidak valid. Masukkan 10-15 digit angka (contoh: 081234567890).'
        });
      }

      // Normalisasi format Indonesia
      const formattedPhone = cleanPhone.startsWith('62') 
        ? '0' + cleanPhone.slice(2) 
        : (cleanPhone.startsWith('0') ? cleanPhone : '0' + cleanPhone);

      // Validasi berat pakaian
      const numWeight = parseFloat(weight);
      if (isNaN(numWeight) || numWeight <= 0 || numWeight > 200) {
        return res.status(400).json({
          status: 'error',
          message: 'Berat cucian harus berupa angka positif antara 0.1 - 200 Kg.'
        });
      }

      const product = (await ProductModel.getByCode(packageCode || 'reguler')) || (await ProductModel.getAll())[0];
      const totalPrice = Math.round(numWeight * (product ? product.harga : 7000));

      const newOrder = await OrderModel.create({
        name: rawName,
        phone: formattedPhone,
        packageCode: product ? product.kode : 'reguler',
        packageName: product ? product.nama : 'Cuci Reguler',
        weight: numWeight,
        price: totalPrice,
        notes: notes ? notes.trim() : 'Pakaian harian campur',
        paymentStatus: paymentStatus || 'Lunas',
        paymentMethod: paymentMethod || 'Tunai',
        readyTime: readyTime || '-'
      });

      // Otomatis daftarkan ke database pelanggan jika belum tercatat
      // Cek berdasarkan nama pelanggan (jika nama baru belum ada di daftar pelanggan)
      let newCustomer = null;
      try {
        const allCusts = await CustomerModel.getAllFromDb();
        const existingCust = allCusts.find(c =>
          c.name.trim().toLowerCase() === rawName.trim().toLowerCase()
        );
        if (!existingCust) {
          newCustomer = await CustomerModel.create({
            name: rawName,
            phone: formattedPhone,
            note: notes ? notes.trim() : 'Pelanggan baru dari Kasir POS'
          });
        }
      } catch (custErr) {
        console.warn('[ApiController] Gagal auto-sync pelanggan:', custErr.message);
      }

      // Kirim notifikasi pesanan baru ke Telegram admin secara aman (tidak menggagalkan proses bisnis)
      await TelegramService.notifyAdminNewOrder(newOrder);

      return res.status(201).json({
        status: 'success',
        message: 'Transaksi kasir berhasil disimpan.',
        data: newOrder,
        customer: newCustomer
      });
    } catch (err) {
      console.error('Error create order:', err);
      return res.status(500).json({ status: 'error', message: err.message });
    }
  }

  /**
   * Endpoint Tambahan: PATCH /api/pesanan/:id/status
   * Memperbarui status pengerjaan pesanan dengan validasi ketat dan error handling.
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   * @returns {Promise<import('express').Response>}
   */
  static async updateStatus(req, res) {
    try {
      const { id } = req.params;
      const rawStatus = req.body && req.body.status;
      const status = typeof rawStatus === 'string' ? rawStatus.trim() : '';

      if (!status) {
        return res.status(400).json({
          status: 'error',
          message: 'Status baru wajib disertakan dan tidak boleh kosong.'
        });
      }

      if (!ALLOWED_ORDER_STATUSES.includes(status)) {
        return res.status(400).json({
          status: 'error',
          message: `Status pesanan tidak valid. Pilihan: ${ALLOWED_ORDER_STATUSES.join(', ')}.`
        });
      }

      const updated = await OrderModel.updateStatus(id, status);
      if (!updated) {
        return res.status(404).json({
          status: 'error',
          message: `Pesanan dengan ID ${id} tidak ditemukan.`
        });
      }

      // Kirim notifikasi perubahan status ke Telegram admin secara aman
      await TelegramService.notifyAdminOrderStatus(updated);

      return res.status(200).json({
        status: 'success',
        message: `Status pesanan ${id} berhasil diubah menjadi ${status}.`,
        data: updated
      });
    } catch (err) {
      console.error('Error update order status:', err);
      return res.status(500).json({ status: 'error', message: err.message });
    }
  }

  /**
   * Endpoint Tambahan: PATCH /api/pesanan/:id/pembayaran
   * Mengubah status pembayaran (Lunas / Belum Lunas) dan metode bayar (Tunai / QRIS)
   */
  static async updatePaymentStatus(req, res) {
    try {
      const { id } = req.params;
      const { paymentStatus, paymentMethod } = req.body;

      if (!paymentStatus) {
        return res.status(400).json({
          status: 'error',
          message: 'Status pembayaran wajib diisi (contoh: Lunas / Belum Lunas).'
        });
      }

      const updated = await OrderModel.updatePaymentStatus(id, paymentStatus, paymentMethod || 'Tunai');
      if (!updated) {
        return res.status(404).json({
          status: 'error',
          message: `Pesanan dengan ID ${id} tidak ditemukan.`
        });
      }

      return res.status(200).json({
        status: 'success',
        message: `Status pembayaran pesanan ${id} berhasil diubah menjadi ${paymentStatus} (${updated.paymentMethod}).`,
        data: updated
      });
    } catch (err) {
      console.error('Error update payment status:', err);
      return res.status(500).json({ status: 'error', message: err.message });
    }
  }

  /**
   * Endpoint Tambahan: GET /api/pelanggan
   */
  static async getPelanggan(req, res) {
    const { q } = req.query || {};
    if (q && typeof q === 'string' && q.trim()) {
      const results = await CustomerModel.searchFromDb(q.trim());
      return res.status(200).json(results);
    }
    const custs = await CustomerModel.getAllFromDb();
    return res.status(200).json(custs);
  }

  // POST /api/pelanggan
  static async createPelanggan(req, res) {
    try {
      const parsed = normalizeCustomerPayload(req.body);
      if (parsed.error) {
        return res.status(400).json({ status: 'error', message: parsed.error });
      }

      const newCust = await CustomerModel.create(parsed.data);
      return res.status(201).json({ status: 'success', message: 'Pelanggan berhasil ditambahkan.', data: newCust });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  }

  // PUT /api/pelanggan/:id
  static async updatePelanggan(req, res) {
    try {
      const { id } = req.params;
      const parsed = normalizeCustomerPayload(req.body);
      if (parsed.error) {
        return res.status(400).json({ status: 'error', message: parsed.error });
      }

      const updated = await CustomerModel.update(id, parsed.data);
      if (!updated) return res.status(404).json({ status: 'error', message: 'Pelanggan tidak ditemukan.' });
      return res.status(200).json({ status: 'success', message: 'Data pelanggan berhasil diperbarui.', data: updated });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  }

  // DELETE /api/pelanggan/:id
  static async deletePelanggan(req, res) {
    try {
      const { id } = req.params;
      await CustomerModel.delete(id);
      return res.status(200).json({ status: 'success', message: `Pelanggan ${id} berhasil dihapus.` });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  }

  // PUT /api/pengaturan/profil
  static updateProfilKasir(req, res) {
    const { name, email, branch } = req.body;
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ status: 'error', message: 'Nama wajib diisi minimal 2 karakter.' });
    }
    const updated = UserModel.updateProfile('sarah', {
      name: name.trim(),
      email: email ? email.trim() : undefined,
      branch: branch ? branch.trim() : undefined
    });
    if (!updated) return res.status(404).json({ status: 'error', message: 'User tidak ditemukan.' });

    // Update session cookie (HttpOnly mencegah pembacaan cookie oleh script XSS)
    const sessionData = encodeURIComponent(JSON.stringify(updated));
    res.setHeader('Set-Cookie', `mylaundry_session=${sessionData}; Path=/; Max-Age=${7 * 24 * 3600}; HttpOnly; SameSite=Lax`);

    return res.status(200).json({ status: 'success', message: 'Profil kasir berhasil diperbarui.', data: updated });
  }

  // PUT /api/pengaturan/toko
  static updateProfilToko(req, res) {
    const { name, branch, address, hours, phone } = req.body;
    if (phone) {
      const cleanPhone = phone.replace(/[^0-9\-+]/g, '');
      if (cleanPhone.length < 8) {
        return res.status(400).json({ status: 'error', message: 'Nomor telepon toko minimal 8 digit.' });
      }
      appConfig.store.phone = cleanPhone;
    }
    if (name) appConfig.store.name = name.trim();
    if (branch) appConfig.store.branch = branch.trim();
    if (address) appConfig.store.address = address.trim();
    if (hours) appConfig.store.hours = hours.trim();

    return res.status(200).json({ status: 'success', message: 'Profil toko berhasil diperbarui.', data: appConfig.store });
  }
}

module.exports = ApiController;
